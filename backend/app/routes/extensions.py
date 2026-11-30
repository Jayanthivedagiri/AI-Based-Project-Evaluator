from fastapi import APIRouter, Depends, HTTPException, status
from app.database import get_database
from app.auth.dependencies import get_current_user, verify_project_access
from app.schemas.extensions import (
    LiveSessionStartRequest,
    LiveSessionFrameRequest,
    LiveSessionCompleteRequest,
    QuestionApprovalRequest,
    AnswerSubmitRequest,
    MentorAnswerEvaluationOverride,
    PresentationNotesUpdateRequest,
    JournalRecommendationRequest,
    JournalShortlistToggleRequest
)
from app.services.gemini_service import analyze_multimodal_frame
from app.services.answer_evaluation_service import evaluate_student_answer
from app.services.cross_source_service import generate_cross_source_comparison
from app.services.notes_diagram_service import generate_notes_and_diagrams_from_ppt
from app.services.journal_service import recommend_journals_for_paper
from datetime import datetime
from bson import ObjectId
from typing import List, Dict, Any, Optional

router = APIRouter(prefix="/api/projects/{id}", tags=["8th Semester Multimodal Extensions"])

# ==============================================================================
# MODULE 1: LIVE VIDEO-BASED REVIEW & QUESTION GENERATION
# ==============================================================================

@router.post("/live-sessions/start")
async def start_live_session(
    id: str,
    payload: LiveSessionStartRequest,
    current_user: dict = Depends(get_current_user)
):
    """Initializes a live project review session with webcam, mic, or screen sharing."""
    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=True)

    session_doc = {
        "_id": ObjectId(),
        "project_id": id,
        "initiated_by_user_id": str(current_user["_id"]),
        "user_role": current_user.get("role", "student"),
        "review_mode": payload.review_mode,
        "speaking_language": payload.speaking_language,
        "status": "Active",
        "started_at": datetime.utcnow(),
        "frames": [],
        "generated_questions": [],
        "transcript_text": ""
    }
    await db.live_sessions.insert_one(session_doc)

    return {
        "success": True,
        "session_id": str(session_doc["_id"]),
        "message": "Live review session initiated successfully.",
        "started_at": session_doc["started_at"]
    }

@router.post("/live-sessions/{session_id}/frame")
async def capture_live_frame(
    id: str,
    session_id: str,
    payload: LiveSessionFrameRequest,
    current_user: dict = Depends(get_current_user)
):
    """
    Processes an extracted keyframe snapshot from the student's webcam or screen share.
    Uses multimodal vision AI to analyze technical elements, code, or diagrams.
    """
    db = get_database()
    await verify_project_access(id, current_user, write_access=True)

    s_query = {"_id": ObjectId(session_id)} if ObjectId.is_valid(session_id) else {"_id": session_id}
    session = await db.live_sessions.find_one({"$and": [{"project_id": id}, s_query]})
    if not session:
        raise HTTPException(status_code=404, detail="Live session record not found.")

    # Multimodal analysis of frame
    analysis = analyze_multimodal_frame(
        payload.frame_base64,
        mime_type="image/jpeg",
        context_text=payload.context_note or ""
    )

    frame_record = {
        "timestamp_seconds": payload.timestamp_seconds,
        "detected_type": analysis.get("detected_type", "Screen Content"),
        "has_diagram": analysis.get("has_diagram", False),
        "summary": analysis.get("summary", ""),
        "technical_elements": analysis.get("technical_elements", []),
        "captured_at": datetime.utcnow()
    }

    await db.live_sessions.update_one(
        {"_id": session["_id"]},
        {"$push": {"frames": frame_record}}
    )

    return {
        "success": True,
        "frame_analysis": frame_record
    }

@router.post("/live-sessions/{session_id}/complete")
async def complete_live_session(
    id: str,
    session_id: str,
    payload: LiveSessionCompleteRequest,
    current_user: dict = Depends(get_current_user)
):
    """
    Finalizes live session, synthesizes audio transcript + visual screen evidence,
    and formulates timestamped technical review questions.
    """
    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=True)

    s_query = {"_id": ObjectId(session_id)} if ObjectId.is_valid(session_id) else {"_id": session_id}
    session = await db.live_sessions.find_one({"$and": [{"project_id": id}, s_query]})
    if not session:
        raise HTTPException(status_code=404, detail="Live session not found.")

    transcript = (payload.audio_transcript or "").strip()
    visual_summaries = [f"[{f.get('timestamp_seconds', 0):.1f}s - {f.get('detected_type')}] {f.get('summary')}" for f in session.get("frames", [])]
    visual_text = "\n".join(visual_summaries)

    # Formulate timestamped review questions based on live multimodal discussion
    new_questions = []
    if transcript or visual_text:
        from app.ai.question_generator import generate_evaluator_questions
        gen = generate_evaluator_questions(
            title=proj.get("title", ""),
            domain=proj.get("domain", ""),
            pdf_text="",
            ppt_text="",
            audio_transcript=transcript,
            project_details=proj
        )
        for q in gen[:5]:
            q["_id"] = ObjectId()
            q["project_id"] = id
            q["source"] = "Live Video Review"
            q["session_id"] = str(session["_id"])
            q["approval_status"] = "Pending Mentor Approval"
            q["created_at"] = datetime.utcnow()
            new_questions.append(q)

        if new_questions:
            await db.questions.insert_many(new_questions)

    await db.live_sessions.update_one(
        {"_id": session["_id"]},
        {"$set": {
            "status": "Completed",
            "duration_seconds": payload.duration_seconds,
            "transcript_text": transcript,
            "visual_evidence_summary": visual_text,
            "completed_at": datetime.utcnow()
        }}
    )

    return {
        "success": True,
        "message": "Live session finalized successfully.",
        "frames_analyzed": len(session.get("frames", [])),
        "questions_generated": len(new_questions)
    }

@router.get("/live-sessions")
async def list_live_sessions(id: str, current_user: dict = Depends(get_current_user)):
    """Retrieves all past and active live review sessions for this project."""
    db = get_database()
    await verify_project_access(id, current_user, write_access=False)
    cursor = db.live_sessions.find({"project_id": id}).sort("started_at", -1)
    sessions = []
    async for s in cursor:
        sessions.append({
            "id": str(s["_id"]),
            "project_id": s["project_id"],
            "review_mode": s.get("review_mode", "LIVE_VIDEO"),
            "status": s.get("status", "Completed"),
            "started_at": s.get("started_at"),
            "completed_at": s.get("completed_at"),
            "duration_seconds": s.get("duration_seconds", 0),
            "frames_count": len(s.get("frames", [])),
            "transcript_snippet": s.get("transcript_text", "")[:120]
        })
    return sessions

@router.put("/questions/{question_id}/approval")
async def update_question_approval(
    id: str,
    question_id: str,
    payload: QuestionApprovalRequest,
    current_user: dict = Depends(get_current_user)
):
    """Allows mentors to approve, edit, or reject AI-generated questions."""
    if current_user.get("role") == "student":
        raise HTTPException(status_code=403, detail="Students cannot modify question approvals.")

    db = get_database()
    await verify_project_access(id, current_user, write_access=True)

    q_query = {"_id": ObjectId(question_id)} if ObjectId.is_valid(question_id) else {"_id": question_id}
    q = await db.questions.find_one({"$and": [{"project_id": id}, q_query]})
    if not q:
        raise HTTPException(status_code=404, detail="Question not found.")

    update_doc = {
        "approval_status": payload.status,
        "updated_at": datetime.utcnow()
    }
    if payload.question_text:
        update_doc["question"] = payload.question_text
    if payload.priority:
        update_doc["priority"] = payload.priority

    await db.questions.update_one({"_id": q["_id"]}, {"$set": update_doc})

    return {
        "success": True,
        "message": f"Question {payload.status} successfully.",
        "question_id": question_id,
        "status": payload.status
    }


# ==============================================================================
# MODULE 2: STUDENT ANSWER EVALUATION & MENTOR OVERRIDE
# ==============================================================================

@router.post("/questions/{question_id}/evaluate-answer")
async def submit_and_evaluate_answer(
    id: str,
    question_id: str,
    payload: AnswerSubmitRequest,
    current_user: dict = Depends(get_current_user)
):
    """
    Submits a student's technical answer and automatically runs NLP evaluation
    against ground-truth project materials (profile, PDF, PPT, and speech).
    """
    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=True)

    q_query = {"_id": ObjectId(question_id)} if ObjectId.is_valid(question_id) else {"_id": question_id}
    q = await db.questions.find_one({"$and": [{"project_id": id}, q_query]})
    if not q:
        raise HTTPException(status_code=404, detail="Question not found.")

    # Fetch reference texts from project files
    pdf_text = ""
    ppt_text = ""
    files = db.project_files.find({"project_id": id})
    async for f in files:
        if f.get("file_type") == "pdf":
            pdf_text += "\n" + f.get("extracted_text", "")
        elif f.get("file_type") == "ppt":
            ppt_text += "\n" + f.get("extracted_text", "")

    # Fetch latest transcript
    transcript = ""
    tr = await db.transcripts.find_one({"project_id": id}, sort=[("created_at", -1)])
    if tr:
        transcript = tr.get("transcript_text", "")

    # Execute answer evaluation
    eval_result = evaluate_student_answer(
        question_text=q.get("question", ""),
        student_answer=payload.answer_text,
        project_details=proj,
        pdf_context=pdf_text,
        ppt_context=ppt_text,
        transcript_context=transcript
    )

    answer_doc = {
        "student_answer": payload.answer_text,
        "submission_mode": payload.submission_mode,
        "audio_file_url": payload.audio_file_url,
        "ai_evaluation": eval_result,
        "ai_classification": eval_result.get("classification"),
        "final_classification": eval_result.get("classification"),
        "mentor_approved": False,
        "answered_at": datetime.utcnow(),
        "answered_by_user_id": str(current_user["_id"])
    }

    await db.questions.update_one({"_id": q["_id"]}, {"$set": answer_doc})

    return {
        "success": True,
        "question_id": question_id,
        "evaluation": eval_result
    }

@router.put("/questions/{question_id}/mentor-evaluation")
async def override_answer_evaluation(
    id: str,
    question_id: str,
    payload: MentorAnswerEvaluationOverride,
    current_user: dict = Depends(get_current_user)
):
    """Allows mentors to verify, approve, or adjust AI answer classifications."""
    if current_user.get("role") == "student":
        raise HTTPException(status_code=403, detail="Students cannot override evaluation results.")

    db = get_database()
    await verify_project_access(id, current_user, write_access=True)

    q_query = {"_id": ObjectId(question_id)} if ObjectId.is_valid(question_id) else {"_id": question_id}
    q = await db.questions.find_one({"$and": [{"project_id": id}, q_query]})
    if not q:
        raise HTTPException(status_code=404, detail="Question record not found.")

    update_fields = {
        "final_classification": payload.classification,
        "mentor_approved": True,
        "mentor_override_reason": payload.override_reason,
        "evaluator_note": payload.mentor_feedback,
        "evaluated_by_mentor_id": str(current_user["_id"]),
        "mentor_evaluated_at": datetime.utcnow()
    }

    await db.questions.update_one({"_id": q["_id"]}, {"$set": update_fields})

    return {
        "success": True,
        "message": f"Answer evaluation set to '{payload.classification}' by mentor.",
        "question_id": question_id,
        "final_classification": payload.classification
    }


# ==============================================================================
# MODULE 3: CROSS-SOURCE PROJECT COMPARISON (MENTOR EXCLUSIVE)
# ==============================================================================

@router.get("/cross-source-comparison")
async def get_cross_source_comparison(
    id: str,
    current_user: dict = Depends(get_current_user)
):
    """Fetches the latest cross-source comparison matrix for the project (Mentor Only)."""
    if current_user.get("role") == "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied: Cross-source comparison audit is accessible exclusively to the Faculty Mentor."
        )

    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=False)
    uid = str(current_user["_id"])
    proj_mentor = str(proj.get("assigned_mentor_id") or proj.get("mentor_id") or proj.get("evaluator_id") or "")
    if proj_mentor and proj_mentor != uid and current_user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied: You are not the assigned mentor for this project."
        )

    existing = await db.cross_source_comparisons.find_one({"project_id": id})
    if existing:
        return {
            "success": True,
            "project_id": id,
            "categories": existing.get("categories", []),
            "generated_at": existing.get("generated_at")
        }

    # If not yet generated, trigger initial compilation
    return await generate_project_cross_comparison(id, current_user)

@router.post("/cross-source-comparison/generate")
async def generate_project_cross_comparison(
    id: str,
    current_user: dict = Depends(get_current_user)
):
    """Runs the 4-source comparison engine across all project artifacts (Mentor Only)."""
    if current_user.get("role") == "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied: Cross-source comparison audit is accessible exclusively to the Faculty Mentor."
        )

    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=True)
    uid = str(current_user["_id"])
    proj_mentor = str(proj.get("assigned_mentor_id") or proj.get("mentor_id") or proj.get("evaluator_id") or "")
    if proj_mentor and proj_mentor != uid and current_user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied: You are not the assigned mentor for this project."
        )

    pdf_text = ""
    ppt_slides = []
    files = db.project_files.find({"project_id": id})
    async for f in files:
        if f.get("file_type") == "pdf":
            pdf_text += "\n" + f.get("extracted_text", "")
        elif f.get("file_type") in ["ppt", "pptx", "presentation"]:
            if f.get("slides_data"):
                ppt_slides.extend(f.get("slides_data", []))
            elif f.get("extracted_text"):
                # Wrap extracted PPT text as slide entries so comparison service parses it
                ppt_slides.append({
                    "slide_number": 1,
                    "title": f.get("original_filename", "Presentation"),
                    "content": [f.get("extracted_text", "")]
                })

    transcript_text = ""
    tr = await db.transcripts.find_one({"project_id": id}, sort=[("created_at", -1)])
    if tr:
        transcript_text = tr.get("transcript_text", "")

    # Also include live defense transcripts from mentor live review sessions
    live_sessions = db.live_review_sessions.find({"project_id": id})
    async for ls in live_sessions:
        ls_id = ls.get("session_id")
        if ls_id:
            cursor = db.live_transcripts.find({"session_id": ls_id}).sort("timestamp_seconds", 1)
            async for lt in cursor:
                transcript_text += f"\n[{lt.get('speaker_role', 'student')}] {lt.get('transcript_text', '')}"

    # Also check audio file extracted_text from project_files
    audio_files = db.project_files.find({"project_id": id, "file_type": "audio"})
    async for af in audio_files:
        if af.get("extracted_text"):
            transcript_text += f"\n[audio recording] {af.get('extracted_text')}"

    visual_text = ""
    last_session = await db.live_sessions.find_one({"project_id": id}, sort=[("started_at", -1)])
    if last_session:
        visual_text = last_session.get("visual_evidence_summary", "")

    categories = generate_cross_source_comparison(
        project_profile=proj,
        pdf_text=pdf_text,
        ppt_slides=ppt_slides,
        transcript_text=transcript_text,
        visual_evidence_text=visual_text
    )

    doc = {
        "project_id": id,
        "categories": categories,
        "generated_at": datetime.utcnow()
    }
    await db.cross_source_comparisons.update_one(
        {"project_id": id},
        {"$set": doc},
        upsert=True
    )

    return {
        "success": True,
        "message": "Cross-source project comparison synthesized successfully.",
        "project_id": id,
        "categories": categories,
        "generated_at": doc["generated_at"]
    }

@router.get("/source-availability")
async def get_source_availability(
    id: str,
    current_user: dict = Depends(get_current_user)
):
    """
    Returns the real-time availability of all 4 comparison sources for a project:
    1. Student Project Details
    2. Uploaded PDF Report
    3. Uploaded PPT Presentation
    4. Live Review Transcript
    """
    if current_user.get("role") == "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied"
        )

    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=False)
    uid = str(current_user["_id"])
    proj_mentor = str(proj.get("assigned_mentor_id") or proj.get("mentor_id") or proj.get("evaluator_id") or "")
    if proj_mentor and proj_mentor != uid and current_user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied: You are not the assigned mentor for this project."
        )

    # Check PDF
    pdf_file = await db.project_files.find_one({"project_id": id, "file_type": "pdf"})
    has_pdf = bool(pdf_file and pdf_file.get("extracted_text"))

    # Check PPT
    ppt_file = await db.project_files.find_one({
        "project_id": id,
        "file_type": {"$in": ["ppt", "pptx", "presentation"]}
    })
    has_ppt = bool(ppt_file and (ppt_file.get("extracted_text") or ppt_file.get("slides_data")))

    # Check Transcript (from db.transcripts, db.live_transcripts, or db.project_files)
    has_transcript = False
    tr = await db.transcripts.find_one({"project_id": id})
    if tr and tr.get("transcript_text"):
        has_transcript = True
    else:
        # Check live review sessions
        ls = await db.live_review_sessions.find_one({"project_id": id})
        if ls:
            lt_count = await db.live_transcripts.count_documents({"session_id": ls.get("session_id")})
            if lt_count > 0:
                has_transcript = True
        if not has_transcript:
            af = await db.project_files.find_one({"project_id": id, "file_type": "audio"})
            if af and af.get("extracted_text"):
                has_transcript = True

    return {
        "success": True,
        "project_id": id,
        "sources": {
            "profile": {
                "available": True,
                "label": "Project Details & Profile",
                "detail": f"{proj.get('title', '')} ({proj.get('domain', '')})"
            },
            "pdf": {
                "available": has_pdf,
                "label": "Uploaded PDF Report",
                "detail": pdf_file.get("original_filename", "PDF Report") if has_pdf else "PDF not uploaded"
            },
            "ppt": {
                "available": has_ppt,
                "label": "Uploaded PPT Presentation",
                "detail": ppt_file.get("original_filename", "Presentation") if has_ppt else "PPT not uploaded"
            },
            "transcript": {
                "available": has_transcript,
                "label": "Live Review Transcript",
                "detail": "Live defense transcript available" if has_transcript else "Live transcript not recorded yet"
            }
        }
    }

@router.post("/cross-source-comparison/{category_index}/verify")
async def verify_comparison_category(
    id: str,
    category_index: int,
    current_user: dict = Depends(get_current_user)
):
    """Allows mentors to verify a specific cross-source finding."""
    if current_user.get("role") == "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied: Cross-source comparison audit is accessible exclusively to the Faculty Mentor."
        )

    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=True)
    uid = str(current_user["_id"])
    proj_mentor = str(proj.get("assigned_mentor_id") or proj.get("mentor_id") or proj.get("evaluator_id") or "")
    if proj_mentor and proj_mentor != uid and current_user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied: You are not the assigned mentor for this project."
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied: You are not the assigned mentor for this project."
        )

    doc = await db.cross_source_comparisons.find_one({"project_id": id})
    if not doc or not doc.get("categories"):
        raise HTTPException(status_code=404, detail="Comparison matrix not found.")

    cats = doc["categories"]
    if category_index < 0 or category_index >= len(cats):
        raise HTTPException(status_code=400, detail="Invalid category index.")

    cats[category_index]["mentor_verified"] = True
    cats[category_index]["verified_by_mentor_id"] = str(current_user["_id"])
    cats[category_index]["verified_at"] = datetime.utcnow().isoformat()

    await db.cross_source_comparisons.update_one(
        {"project_id": id},
        {"$set": {"categories": cats}}
    )

    return {
        "success": True,
        "message": f"Category '{cats[category_index]['category']}' verified by mentor.",
        "category": cats[category_index]
    }


# ==============================================================================
# ==============================================================================
# MODULE 4: AUTOMATIC NOTES & DIAGRAM GENERATION (MENTOR EXCLUSIVE)
# ==============================================================================

@router.get("/presentation-notes")
async def get_presentation_notes(id: str, current_user: dict = Depends(get_current_user)):
    """Retrieves generated PPT notes and Mermaid diagrams for this project (Mentor Only)."""
    if current_user.get("role") == "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied: Generated review notes and presentation assets are accessible exclusively to the Faculty Mentor."
        )
    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=False)
    uid = str(current_user["_id"])
    proj_mentor = str(proj.get("assigned_mentor_id") or proj.get("mentor_id") or "")
    if proj_mentor and proj_mentor != uid and current_user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied: You are not the assigned mentor for this project."
        )

    notes_doc = await db.presentation_notes.find_one({"project_id": id})
    if not notes_doc:
        # Check if PPT exists to generate
        ppt_file = await db.project_files.find_one({"project_id": id, "file_type": "ppt"})
        if not ppt_file:
            return {
                "success": False,
                "has_notes": False,
                "message": "No PowerPoint presentation has been uploaded for this project yet."
            }
        return await generate_presentation_notes(id, current_user)

    return {
        "success": True,
        "has_notes": True,
        "project_id": id,
        "executive_summary": notes_doc.get("executive_summary", ""),
        "slide_notes": notes_doc.get("slide_notes", []),
        "diagrams": notes_doc.get("diagrams", []),
        "updated_at": notes_doc.get("updated_at")
    }

@router.post("/presentation-notes/generate")
async def generate_presentation_notes(id: str, current_user: dict = Depends(get_current_user)):
    """Analyzes uploaded PPT/PPTX slides and synthesizes structured notes and Mermaid diagrams (Mentor Only)."""
    if current_user.get("role") == "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied: Generated review notes and presentation assets are accessible exclusively to the Faculty Mentor."
        )
    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=True)
    uid = str(current_user["_id"])
    proj_mentor = str(proj.get("assigned_mentor_id") or proj.get("mentor_id") or "")
    if proj_mentor and proj_mentor != uid and current_user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied: You are not the assigned mentor for this project."
        )

    ppt_file = await db.project_files.find_one({"project_id": id, "file_type": "ppt"})
    if not ppt_file or not ppt_file.get("slides_data"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a PowerPoint presentation (.ppt/.pptx) first to generate presentation notes and diagrams."
        )

    slides = ppt_file.get("slides_data", [])
    result = generate_notes_and_diagrams_from_ppt(
        project_title=proj.get("title", ""),
        domain=proj.get("domain", ""),
        slides=slides,
        project_context=proj.get("objective", "")
    )

    doc = {
        "project_id": id,
        "executive_summary": result.get("executive_summary", ""),
        "slide_notes": result.get("slide_notes", []),
        "diagrams": result.get("diagrams", []),
        "updated_at": datetime.utcnow()
    }

    await db.presentation_notes.update_one(
        {"project_id": id},
        {"$set": doc},
        upsert=True
    )

    return {
        "success": True,
        "has_notes": True,
        "message": f"Generated notes for {len(result.get('slide_notes', []))} slides and {len(result.get('diagrams', []))} diagrams.",
        "project_id": id,
        "executive_summary": doc["executive_summary"],
        "slide_notes": doc["slide_notes"],
        "diagrams": doc["diagrams"],
        "updated_at": doc["updated_at"]
    }

@router.put("/presentation-notes")
async def update_presentation_notes(
    id: str,
    payload: PresentationNotesUpdateRequest,
    current_user: dict = Depends(get_current_user)
):
    """Allows mentor to edit generated notes and diagrams."""
    if current_user.get("role") == "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied: Generated review notes and presentation assets are accessible exclusively to the Faculty Mentor."
        )
    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=True)
    uid = str(current_user["_id"])
    proj_mentor = str(proj.get("assigned_mentor_id") or proj.get("mentor_id") or "")
    if proj_mentor and proj_mentor != uid and current_user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied: You are not the assigned mentor for this project."
        )

    update_fields = {
        "slide_notes": payload.notes,
        "updated_at": datetime.utcnow()
    }
    if payload.executive_summary is not None:
        update_fields["executive_summary"] = payload.executive_summary
    if payload.diagrams is not None:
        update_fields["diagrams"] = payload.diagrams

    await db.presentation_notes.update_one(
        {"project_id": id},
        {"$set": update_fields}
    )

    return {
        "success": True,
        "message": "Presentation notes updated successfully."
    }


# ==============================================================================
# MODULE 5: RESEARCH JOURNAL RECOMMENDATIONS
# ==============================================================================

@router.post("/journal-recommendations")
async def get_journal_recommendations(
    id: str,
    payload: JournalRecommendationRequest,
    current_user: dict = Depends(get_current_user)
):
    """
    Analyzes research paper parameters and recommends vetted, indexed journals
    with official submission links and verified open-access / APC rates.
    """
    db = get_database()
    await verify_project_access(id, current_user, write_access=True)

    recommendations = recommend_journals_for_paper(
        title=payload.paper_title,
        abstract=payload.abstract,
        keywords=payload.keywords,
        domain=payload.research_domain,
        publication_type=payload.publication_type or "Journal"
    )

    # Save to project journal recommendations collection
    student_id = str(current_user["_id"])
    doc = {
        "project_id": id,
        "student_id": student_id,
        "input_paper": {
            "title": payload.paper_title,
            "abstract": payload.abstract,
            "keywords": payload.keywords,
            "domain": payload.research_domain,
            "publication_type": payload.publication_type
        },
        "recommendations": recommendations,
        "recommended_at": datetime.utcnow()
    }

    await db.journal_recommendations.update_one(
        {"project_id": id},
        {"$set": doc},
        upsert=True
    )

    # Also fetch current student shortlist to include with response
    shortlist_doc = await db.journal_shortlists.find_one({"project_id": id, "student_id": student_id})
    shortlist_names = [item["journal_name"] for item in (shortlist_doc.get("journals", []) if shortlist_doc else [])]

    return {
        "success": True,
        "project_id": id,
        "student_id": student_id,
        "recommendations_count": len(recommendations),
        "recommendations": recommendations,
        "shortlisted_journal_names": shortlist_names
    }

@router.get("/journal-recommendations")
async def fetch_saved_journal_recommendations(
    id: str,
    current_user: dict = Depends(get_current_user)
):
    """Retrieves saved research journal recommendations for the project."""
    db = get_database()
    await verify_project_access(id, current_user, write_access=False)
    student_id = str(current_user["_id"])

    doc = await db.journal_recommendations.find_one({"project_id": id})
    shortlist_doc = await db.journal_shortlists.find_one({"project_id": id, "student_id": student_id})
    shortlisted_journals = shortlist_doc.get("journals", []) if shortlist_doc else []
    shortlist_names = [item["journal_name"] for item in shortlisted_journals]

    if not doc:
        return {
            "success": True,
            "has_recommendations": False,
            "recommendations": [],
            "shortlisted_journal_names": shortlist_names,
            "shortlisted_journals": shortlisted_journals
        }

    return {
        "success": True,
        "has_recommendations": True,
        "input_paper": doc.get("input_paper", {}),
        "recommendations": doc.get("recommendations", []),
        "shortlisted_journal_names": shortlist_names,
        "shortlisted_journals": shortlisted_journals,
        "recommended_at": doc.get("recommended_at")
    }

@router.post("/journal-shortlist/toggle")
async def toggle_journal_shortlist(
    id: str,
    payload: JournalShortlistToggleRequest,
    current_user: dict = Depends(get_current_user)
):
    """
    Saves or removes a journal from the student's personal shortlist.
    Ensures that only the authenticated student's own shortlist is affected.
    """
    db = get_database()
    await verify_project_access(id, current_user, write_access=False)
    student_id = str(current_user["_id"])

    shortlist_doc = await db.journal_shortlists.find_one({"project_id": id, "student_id": student_id})
    journals = shortlist_doc.get("journals", []) if shortlist_doc else []

    existing_idx = next((idx for idx, item in enumerate(journals) if item.get("journal_name") == payload.journal_name), None)

    if existing_idx is not None:
        # Remove from shortlist
        journals.pop(existing_idx)
        is_shortlisted = False
        message = f"Removed '{payload.journal_name}' from your shortlist."
    else:
        # Add to shortlist
        journals.append({
            "journal_name": payload.journal_name,
            "publisher": payload.publisher,
            "issn": payload.issn,
            "official_website": payload.official_website,
            "submission_link": payload.submission_link,
            "submission_status": payload.submission_status,
            "relevance_score": payload.relevance_score,
            "saved_at": datetime.utcnow()
        })
        is_shortlisted = True
        message = f"Saved '{payload.journal_name}' to your shortlist."

    await db.journal_shortlists.update_one(
        {"project_id": id, "student_id": student_id},
        {"$set": {
            "project_id": id,
            "student_id": student_id,
            "journals": journals,
            "updated_at": datetime.utcnow()
        }},
        upsert=True
    )

    return {
        "success": True,
        "message": message,
        "is_shortlisted": is_shortlisted,
        "shortlisted_count": len(journals),
        "shortlisted_journal_names": [j["journal_name"] for j in journals],
        "shortlisted_journals": journals
    }

@router.get("/journal-shortlist")
async def get_journal_shortlist(
    id: str,
    current_user: dict = Depends(get_current_user)
):
    """Retrieves the authenticated student's shortlisted journals for the project."""
    db = get_database()
    await verify_project_access(id, current_user, write_access=False)
    student_id = str(current_user["_id"])

    shortlist_doc = await db.journal_shortlists.find_one({"project_id": id, "student_id": student_id})
    journals = shortlist_doc.get("journals", []) if shortlist_doc else []

    return {
        "success": True,
        "project_id": id,
        "student_id": student_id,
        "count": len(journals),
        "shortlisted_journal_names": [j["journal_name"] for j in journals],
        "shortlisted_journals": journals
    }
