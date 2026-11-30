from fastapi import APIRouter, Depends, HTTPException, status
from app.database import get_database
from app.auth.dependencies import get_current_user, verify_project_access
from app.ai.analyzer import analyze_project_content
from app.ai.term_explainer import explain_term
from app.schemas.analysis import (
    ProjectAnalysisResponse,
    MissingAreaItem,
    ConsistencyItem,
    TranscriptResponse,
    TranscriptUpdateRequest,
    TermExplainRequest,
    TermExplainResponse
)
from datetime import datetime
from bson import ObjectId
from typing import List

router = APIRouter(prefix="/api/projects/{id}", tags=["Analysis"])

@router.post("/analyze")
async def run_analysis(id: str, current_user: dict = Depends(get_current_user)):
    # Restrict AI analysis execution to Mentor/Evaluator
    if current_user.get("role") == "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Students cannot trigger AI analysis or question generation. The AI review pipeline is initiated exclusively by the Mentor."
        )

    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=True)

    # Fetch uploaded files text
    pdf_text = ""
    ppt_text = ""
    audio_transcript = ""


    files_cursor = db.project_files.find({"project_id": id})
    async for f in files_cursor:
        ftype = f.get("file_type")
        text = f.get("extracted_text", "")
        if ftype == "pdf":
            pdf_text += "\n" + text
        elif ftype == "ppt":
            ppt_text += "\n" + text
        elif ftype == "audio":
            audio_transcript += "\n" + text

    # Only accept transcript from transcripts collection if an active audio file or recording exists
    has_active_audio_file = await db.project_files.count_documents({"project_id": id, "file_type": "audio"}) > 0
    has_active_recording = await db.recordings.count_documents({"project_id": id}) > 0
    
    if not (has_active_audio_file or has_active_recording):
        # Stale transcript cleanup: No active audio recording exists, do not use stale audio transcripts
        audio_transcript = ""
    else:
        # Also check transcripts collection and relevance
        latest_transcript = await db.transcripts.find_one({"project_id": id}, sort=[("created_at", -1)])
        if latest_transcript:
            t_text = latest_transcript.get("transcript_text", "")
            t_rel = latest_transcript.get("relevance")
            if not t_rel and t_text.strip():
                from app.services.gemini_service import validate_project_relevance
                t_rel = validate_project_relevance(t_text.strip(), proj, pdf_text=pdf_text.strip())
                await db.transcripts.update_one({"_id": latest_transcript["_id"]}, {"$set": {"relevance": t_rel}})

            # RELEVANCE & EVALUATOR REVIEW ENFORCEMENT:
            # If audio was evaluated as unrelated (False), do not pass it into project synthesis!
            if t_rel and t_rel.get("is_relevant") is False:
                if not pdf_text.strip() and not ppt_text.strip():
                    raise HTTPException(
                        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                        detail="Recorded audio explanation was identified as unrelated to this project. Review questions were not generated. Please record or upload the correct project defense audio."
                    )
                audio_transcript = ""  # Discard genuinely unrelated audio if other documents are present
            elif t_rel and t_rel.get("is_relevant") is None:
                # If relevance is uncertain, send for evaluator review and allow questions to be formulated
                audio_transcript = t_text
            elif t_rel and t_rel.get("is_relevant") is True:
                audio_transcript = t_text
            else:
                audio_transcript = t_text

    # Validate that at least one valid source material is available before triggering analysis
    if not pdf_text.strip() and not ppt_text.strip() and not audio_transcript.strip():
        # Clean up any lingering ungrounded data
        await db.questions.delete_many({
            "project_id": id,
            "asked": False,
            "$or": [{"student_answer": None}, {"student_answer": ""}]
        })
        await db.missing_areas.delete_many({"project_id": id})
        await db.consistency_checks.delete_many({"project_id": id})
        await db.project_analysis.delete_many({"project_id": id})
        await db.projects.update_one(
            {"_id": ObjectId(id)},
            {"$set": {"status": "Pending", "updated_at": datetime.utcnow()}}
        )
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Analysis unavailable — no PDF report or voice recording is available. Please upload a PDF or record audio before re-analyzing."
        )

    # Execute AI Analysis Pipeline
    results = analyze_project_content(
        project_id=id,
        title=proj.get("title", ""),
        domain=proj.get("domain", ""),
        pdf_text=pdf_text.strip(),
        ppt_text=ppt_text.strip(),
        audio_transcript=audio_transcript.strip(),
        project_details=proj
    )

    analysis_data = results["analysis"]
    analysis_data["project_id"] = id
    analysis_data["updated_at"] = datetime.utcnow()

    # Save or update analysis
    existing_analysis = await db.project_analysis.find_one({"project_id": id})
    if existing_analysis:
        await db.project_analysis.update_one({"project_id": id}, {"$set": analysis_data})
        analysis_id = str(existing_analysis["_id"])
    else:
        analysis_data["_id"] = ObjectId()
        analysis_data["created_at"] = datetime.utcnow()
        await db.project_analysis.insert_one(analysis_data)
        analysis_id = str(analysis_data["_id"])

    # Clear old missing areas and questions before inserting new ones
    await db.missing_areas.delete_many({"project_id": id})
    if results.get("missing_areas"):
        for m in results["missing_areas"]:
            m["_id"] = ObjectId()
        await db.missing_areas.insert_many(results["missing_areas"])

    await db.questions.delete_many({
        "project_id": id,
        "asked": False,
        "$or": [{"student_answer": None}, {"student_answer": ""}]
    })
    if results.get("questions"):
        for q in results["questions"]:
            q["_id"] = ObjectId()
            q["project_id"] = id
            q["created_at"] = datetime.utcnow()
        await db.questions.insert_many(results["questions"])

    await db.consistency_checks.delete_many({"project_id": id})
    if results.get("consistency"):
        for c in results["consistency"]:
            c["_id"] = ObjectId()
        await db.consistency_checks.insert_many(results["consistency"])

    # Update project status
    await db.projects.update_one(
        {"_id": ObjectId(id)},
        {"$set": {"status": "Completed", "updated_at": datetime.utcnow()}}
    )

    return {
        "success": True,
        "message": "AI Analysis completed successfully",
        "analysis_id": analysis_id,
        "missing_areas_count": len(results.get("missing_areas", [])),
        "questions_count": len(results.get("questions", [])),
        "consistency_items_count": len(results.get("consistency", []))
    }

@router.get("/analysis", response_model=ProjectAnalysisResponse)
async def get_analysis(id: str, current_user: dict = Depends(get_current_user)):
    db = get_database()
    await verify_project_access(id, current_user, write_access=False)
    doc = await db.project_analysis.find_one({"project_id": id})
    if not doc:
        raise HTTPException(status_code=404, detail="Analysis not found for this project")
    
    return {
        "id": str(doc["_id"]),
        "project_id": doc["project_id"],
        "project_title": doc.get("project_title", "Not Mentioned"),
        "domain": doc.get("domain", "Not Mentioned"),
        "problem_statement": doc.get("problem_statement", "Not Mentioned"),
        "objective": doc.get("objective", "Not Mentioned"),
        "existing_system": doc.get("existing_system", "Not Mentioned"),
        "proposed_system": doc.get("proposed_system", "Not Mentioned"),
        "technologies": doc.get("technologies", []),
        "programming_languages": doc.get("programming_languages", []),
        "frameworks": doc.get("frameworks", []),
        "architecture": doc.get("architecture", "Not Mentioned"),
        "modules": doc.get("modules", []),
        "algorithms": doc.get("algorithms", []),
        "dataset": doc.get("dataset", "Not Mentioned"),
        "dataset_size": doc.get("dataset_size", "Not Mentioned"),
        "methodology": doc.get("methodology", "Not Mentioned"),
        "implementation": doc.get("implementation", "Not Mentioned"),
        "results": doc.get("results", "Not Mentioned"),
        "evaluation_metrics": doc.get("evaluation_metrics", []),
        "limitations": doc.get("limitations", []),
        "future_scope": doc.get("future_scope", []),
        "summary": doc.get("summary", ""),
        "analysis_status": doc.get("analysis_status", "Completed"),
        "created_at": doc.get("created_at"),
        "updated_at": doc.get("updated_at")
    }

@router.get("/missing", response_model=List[MissingAreaItem])
@router.get("/missing-areas", response_model=List[MissingAreaItem])
async def get_missing_areas(id: str, current_user: dict = Depends(get_current_user)):
    db = get_database()
    await verify_project_access(id, current_user, write_access=False)
    cursor = db.missing_areas.find({"project_id": id})
    items = []
    async for m in cursor:
        items.append({
            "id": str(m["_id"]),
            "project_id": m["project_id"],
            "category": m.get("category", "General"),
            "item": m.get("item", ""),
            "description": m.get("description", ""),
            "severity": m.get("severity", "Medium"),
            "source": m.get("source", "Project Document"),
            "status": m.get("status", "Open")
        })
    return items

@router.post("/missing-areas/{area_id}/verify")
async def verify_missing_area(id: str, area_id: str, current_user: dict = Depends(get_current_user)):
    db = get_database()
    await verify_project_access(id, current_user, write_access=True)
    area = await db.missing_areas.find_one({"_id": ObjectId(area_id), "project_id": id})
    if not area:
        raise HTTPException(status_code=404, detail="Area not found")
    
    new_status = "Verified" if area.get("status") == "Open" else "Open"
    await db.missing_areas.update_one({"_id": ObjectId(area_id)}, {"$set": {"status": new_status}})
    return {"id": area_id, "status": new_status}

@router.get("/consistency", response_model=List[ConsistencyItem])
async def get_consistency(id: str, current_user: dict = Depends(get_current_user)):
    db = get_database()
    await verify_project_access(id, current_user, write_access=False)
    cursor = db.consistency_checks.find({"project_id": id})

    items = []
    async for c in cursor:
        items.append({
            "id": str(c["_id"]),
            "project_id": c["project_id"],
            "source_a": c.get("source_a", ""),
            "source_b": c.get("source_b", ""),
            "issue_type": c.get("issue_type", "Discrepancy"),
            "description": c.get("description", ""),
            "evidence": c.get("evidence", ""),
            "severity": c.get("severity", "Medium"),
            "verification_question": c.get("verification_question", ""),
            "status": c.get("status", "Requires Verification")
        })
    return items

@router.get("/transcript", response_model=List[TranscriptResponse])
async def get_transcripts(id: str, current_user: dict = Depends(get_current_user)):
    db = get_database()
    cursor = db.transcripts.find({"project_id": id}).sort("created_at", -1)
    items = []
    is_student = current_user.get("role") == "student"
    async for t in cursor:
        items.append({
            "id": str(t["_id"]),
            "project_id": t["project_id"],
            "file_id": t.get("file_id"),
            # Audio Privacy: Students must not access raw mentor audio file URL
            "file_url": None if is_student else t.get("file_url"),
            "transcript_text": t.get("transcript_text", ""),
            "language": t.get("language", "English"),
            "review_mode": t.get("review_mode", "ASYNCHRONOUS"),
            "confidence": t.get("confidence", 0.95),
            "duration": t.get("duration", 0),
            "timestamps": t.get("timestamps", []),
            "relevance": t.get("relevance"),
            "created_at": t.get("created_at")
        })
    return items

@router.put("/transcript/{transcript_id}")
async def update_transcript(
    id: str,
    transcript_id: str,
    payload: TranscriptUpdateRequest,
    current_user: dict = Depends(get_current_user)
):
    """
    Allow students and evaluators to review, edit, and correct transcription errors.
    Re-evaluates project relevance upon saving and updates associated records.
    """
    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=True)

    t_id_query = {"_id": ObjectId(transcript_id)} if ObjectId.is_valid(transcript_id) else {"_id": transcript_id}
    existing = await db.transcripts.find_one({"$and": [{"project_id": id}, t_id_query]})
    if not existing:
        raise HTTPException(status_code=404, detail="Transcript record not found")

    new_text = (payload.transcript_text or "").strip()
    if not new_text:
        raise HTTPException(status_code=400, detail="Transcript text cannot be empty")

    # Fetch PDF context if available
    pdf_text = ""
    pdf_files = db.project_files.find({"project_id": id, "file_type": "pdf"})
    async for pf in pdf_files:
        pdf_text += "\n" + pf.get("extracted_text", "")

    from app.services.gemini_service import validate_project_relevance
    new_relevance = validate_project_relevance(new_text, proj, pdf_text=pdf_text.strip())

    update_fields = {
        "transcript_text": new_text,
        "relevance": new_relevance,
        "updated_at": datetime.utcnow()
    }
    if payload.language:
        update_fields["language"] = payload.language

    await db.transcripts.update_one({"_id": existing["_id"]}, {"$set": update_fields})

    # Also update associated project_file and recording if linked
    if existing.get("file_id"):
        try:
            fid = ObjectId(existing["file_id"]) if ObjectId.is_valid(existing["file_id"]) else existing["file_id"]
            await db.project_files.update_one({"_id": fid}, {"$set": {"extracted_text": new_text}})
        except Exception:
            pass

    if existing.get("recording_id"):
        try:
            rid = ObjectId(existing["recording_id"]) if ObjectId.is_valid(existing["recording_id"]) else existing["recording_id"]
            await db.recordings.update_one({"_id": rid}, {"$set": {"relevance": new_relevance}})
        except Exception:
            pass

    # Update project last_audio_relevance
    await db.projects.update_one(
        {"_id": ObjectId(id)},
        {"$set": {"last_audio_relevance": new_relevance, "updated_at": datetime.utcnow()}}
    )

    return {
        "success": True,
        "message": "Transcript updated and relevance re-evaluated successfully",
        "transcript_id": str(existing["_id"]),
        "transcript_text": new_text,
        "relevance": new_relevance
    }


# Global Explainer router
term_router = APIRouter(prefix="/api", tags=["Explainer"])

@term_router.post("/explain-term", response_model=TermExplainResponse)
async def explain_technical_term(payload: TermExplainRequest):
    return explain_term(payload.term, payload.context)
