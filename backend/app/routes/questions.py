import re
from fastapi import APIRouter, Depends, HTTPException, status, Query
from app.database import get_database
from app.auth.dependencies import get_current_user, verify_project_access
from app.schemas.analysis import QuestionItem
from app.ai.question_generator import generate_grounded_questions
from pydantic import BaseModel
from datetime import datetime
from bson import ObjectId
from typing import List, Optional

router = APIRouter(prefix="/api/projects/{id}/questions", tags=["Questions"])

class QuestionUpdatePayload(BaseModel):
    asked: Optional[bool] = None
    satisfaction: Optional[str] = None # Satisfactory, Requires Clarification, Unsatisfactory
    evaluator_note: Optional[str] = None
    student_answer: Optional[str] = None

from typing import List, Optional, Dict

class StudentAnswerPayload(BaseModel):
    answer: str

class BatchAnswersPayload(BaseModel):
    answers: Dict[str, str] # { question_id: answer_text }

class QuestionGenerateRequest(BaseModel):
    source: Optional[str] = "combined" # 'pdf', 'voice', 'combined'

class CustomQuestionCreate(BaseModel):
    question: str
    category: str = "Technical"
    difficulty: str = "Intermediate"
    priority: str = "Medium"
    reason: Optional[str] = "Evaluator custom inquiry during live review"
    related_component: Optional[str] = "General Review"

@router.get("", response_model=List[QuestionItem])
async def list_questions(
    id: str,
    category: Optional[str] = None,
    priority: Optional[str] = None,
    difficulty: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=False)

    query = {"project_id": id}


    if category and category != "All":
        query["category"] = category
    if priority and priority != "All":
        query["priority"] = priority
    if difficulty and difficulty != "All":
        query["difficulty"] = difficulty

    cursor = db.questions.find(query).sort("created_at", 1)
    results = []
    async for q in cursor:
        results.append({
            "id": str(q["_id"]),
            "project_id": q["project_id"],
            "question": q.get("question", ""),
            "category": q.get("category", "General"),
            "difficulty": q.get("difficulty", "Intermediate"),
            "priority": q.get("priority", "Medium"),
            "reason": q.get("reason", ""),
            "related_component": q.get("related_component", "General"),
            "source": q.get("source", "Project Materials"),
            "asked": q.get("asked", False),
            "satisfaction": q.get("satisfaction"),
            "evaluator_note": q.get("evaluator_note"),
            "student_answer": q.get("student_answer"),
            "submission_status": q.get("submission_status") or ("submitted" if q.get("student_answer") and proj.get("answer_submission_status") == "submitted" else ("draft" if q.get("student_answer") else "pending")),
            "answered_at": q.get("answered_at"),
            "answered_by": q.get("answered_by"),
            "created_at": q.get("created_at")
        })
    return results

@router.post("/{question_id}/answer")
async def submit_student_answer(
    id: str,
    question_id: str,
    payload: StudentAnswerPayload,
    current_user: dict = Depends(get_current_user)
):
    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=True)

    try:
        qid = ObjectId(question_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid question ID")

    q = await db.questions.find_one({"_id": qid, "project_id": id})
    if not q:
        raise HTTPException(status_code=404, detail="Question not found")


    # CRITICAL BACKEND LOCK CHECK:
    # If this specific question or the project overall has already been submitted, REJECT modification.
    # Return 409 Conflict as requested.
    is_already_submitted = (
        q.get("submission_status") == "submitted"
        or proj.get("answer_submission_status") == "submitted"
    )
    if is_already_submitted:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This answer has already been submitted and cannot be modified. Editing is no longer allowed."
        )

    answer_text = payload.answer.strip()
    if not answer_text:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Answer cannot be empty."
        )

    now = datetime.utcnow()
    submitted_by = str(current_user["_id"])

    # Atomically save and lock this individual question
    await db.questions.update_one(
        {"_id": qid},
        {"$set": {
            "student_answer": answer_text,
            "submission_status": "submitted",
            "answered_at": now,
            "answered_by": submitted_by
        }}
    )

    return {
        "id": question_id,
        "student_answer": answer_text,
        "submission_status": "submitted",
        "answered_at": now,
        "message": "Your answer has been submitted successfully. Editing is no longer allowed."
    }

@router.post("/submit-all")
async def submit_all_student_answers(
    id: str,
    payload: BatchAnswersPayload,
    current_user: dict = Depends(get_current_user)
):
    """
    Final Atomic Answer Submission.
    Validates ownership, saves all answers, locks the project and all questions permanently.
    Once submitted, answers become completely immutable.
    """
    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=True)


    # PERMANENT BACKEND LOCK ENFORCEMENT
    if proj.get("answer_submission_status") == "submitted":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Answers have already been submitted and cannot be modified. Editing is no longer allowed."
        )

    now = datetime.utcnow()
    submitted_by = str(current_user["_id"])
    answers_map = payload.answers or {}

    # Atomically write/update each question answer and lock its status
    for q_id_str, ans_text in answers_map.items():
        try:
            qid = ObjectId(q_id_str)
            await db.questions.update_one(
                {"_id": qid, "project_id": id},
                {"$set": {
                    "student_answer": (ans_text or "").strip(),
                    "submission_status": "submitted",
                    "answered_at": now,
                    "answered_by": submitted_by
                }}
            )
        except Exception:
            continue

    # Also lock any remaining questions for this project to submitted status
    await db.questions.update_many(
        {"project_id": id},
        {"$set": {
            "submission_status": "submitted"
        }}
    )

    # Mark the project permanently locked
    await db.projects.update_one(
        {"_id": pid},
        {"$set": {
            "answer_submission_status": "submitted",
            "answers_submitted_at": now,
            "answers_submitted_by": submitted_by,
            "updated_at": now
        }}
    )

    return {
        "success": True,
        "message": "Your answers have been submitted successfully. Editing is no longer allowed.",
        "status": "submitted",
        "answer_submission_status": "submitted",
        "submitted_at": now
    }

@router.post("/generate")
async def regenerate_questions(
    id: str,
    payload: Optional[QuestionGenerateRequest] = None,
    current_user: dict = Depends(get_current_user)
):
    if current_user.get("role") == "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Students cannot generate questions. Question generation is controlled by the Mentor."
        )

    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=True)


    selected_source = (payload.source if payload and payload.source else "combined").strip().lower()

    # Retrieve all files
    pdf_text = ""
    transcript_text = ""

    files_cursor = db.project_files.find({"project_id": id})
    async for f in files_cursor:
        ftype = f.get("file_type")
        text = f.get("extracted_text", "")
        if ftype == "pdf":
            pdf_text += "\n" + text
        elif ftype == "audio":
            transcript_text += "\n" + text

    # Check if an active audio file or recording exists
    has_active_audio_file = await db.project_files.count_documents({"project_id": id, "file_type": "audio"}) > 0
    has_active_recording = await db.recordings.count_documents({"project_id": id}) > 0
    if not (has_active_audio_file or has_active_recording):
        transcript_text = ""

    pdf_available = bool(pdf_text.strip())
    voice_available = bool(transcript_text.strip())

    # Check transcript relevance validation
    latest_transcript = None
    voice_relevance = None
    if voice_available:
        latest_transcript = await db.transcripts.find_one({"project_id": id}, sort=[("created_at", -1)])
        if latest_transcript:
            voice_relevance = latest_transcript.get("relevance")
            if not voice_relevance and transcript_text.strip():
                from app.services.gemini_service import validate_project_relevance
                voice_relevance = validate_project_relevance(transcript_text.strip(), proj, pdf_text=pdf_text.strip())
                await db.transcripts.update_one(
                    {"_id": latest_transcript["_id"]},
                    {"$set": {"relevance": voice_relevance}}
                )

    # Validate source availability & audio relevance
    if selected_source == "pdf" and not pdf_available:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="PDF Report has not been uploaded for this project yet. Please upload a project report PDF."
        )

    if selected_source == "voice":
        if not voice_available:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Voice recording has not been recorded or uploaded for this project yet. Please record/upload student audio."
            )
        
        # Audio Relevance Enforcement for Voice Mode:
        # Genuinely unrelated audio is rejected; uncertain audio is allowed for evaluator review
        if voice_relevance and voice_relevance.get("is_relevant") is False:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Audio appears unrelated to this project. Questions were not generated."
            )

    if selected_source == "combined":
        # If voice is present but genuinely unrelated, do NOT mix unrelated audio into questions.
        if voice_available and voice_relevance:
            if voice_relevance.get("is_relevant") is False:
                if pdf_available:
                    selected_source = "pdf"
                    transcript_text = ""  # Purge unrelated audio from question generation
                else:
                    raise HTTPException(
                        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                        detail="Audio appears unrelated to this project. Questions were not generated."
                    )
        # If combined was requested but only one source is currently present, adapt dynamically
        if voice_available and not pdf_available:
            selected_source = "voice"
        elif pdf_available and not voice_available:
            selected_source = "pdf"

    if not pdf_available and not voice_available:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Neither a PDF report nor a Voice recording is available. Please upload at least one source material to generate questions."
        )

    # Fetch or auto-create analysis document if not yet generated
    analysis_doc = await db.project_analysis.find_one({"project_id": id})
    if not analysis_doc:
        from app.ai.analyzer import analyze_project_content
        analyzed = analyze_project_content(
            project_id=id,
            title=proj.get("title", ""),
            domain=proj.get("domain", ""),
            pdf_text=pdf_text.strip(),
            audio_transcript=transcript_text.strip(),
            project_details=proj
        )
        analysis_doc = analyzed["analysis"]
        analysis_doc["project_id"] = id
        analysis_doc["_id"] = ObjectId()
        analysis_doc["created_at"] = datetime.utcnow()
        await db.project_analysis.insert_one(analysis_doc)

    # Fetch missing areas
    missing_cursor = db.missing_areas.find({"project_id": id})
    missing_areas = []
    async for m in missing_cursor:
        missing_areas.append(m)

    combined_text = f"{pdf_text}\n{transcript_text}".strip()

    # Check for completely unrelated topics if combined is requested
    unrelated_warning = None
    if selected_source == "combined" and pdf_available and voice_available:
        # Check title / core keyword overlap (case-insensitive words >= 4 chars)
        pdf_words = set(re.findall(r'[a-zA-Z]{4,}', pdf_text.lower()))
        voice_words = set(re.findall(r'[a-zA-Z]{4,}', transcript_text.lower()))
        common_words = pdf_words.intersection(voice_words)
        # Filter out common stop words
        stop_words = {"this", "that", "with", "from", "have", "were", "they", "will", "been", "project", "system", "using", "which", "about", "their", "there"}
        significant_common = common_words - stop_words
        if len(significant_common) < 3 and len(pdf_words) > 10 and len(voice_words) > 10:
            unrelated_warning = (
                "The uploaded PDF report and student voice explanation appear to address different project topics. "
                "Questions were generated using available content, but you can also generate targeted questions exclusively from PDF or exclusively from Voice."
            )

    new_questions = generate_grounded_questions(
        project_id=id,
        extracted_fields=analysis_doc,
        missing_areas=missing_areas,
        combined_text=combined_text,
        source=selected_source,
        pdf_text=pdf_text,
        transcript_text=transcript_text
    )

    # Delete old unasked questions or refresh (preserve questions that students have answered)
    await db.questions.delete_many({
        "project_id": id,
        "asked": False,
        "$or": [{"student_answer": None}, {"student_answer": ""}]
    })

    for q in new_questions:
        q["_id"] = ObjectId()
        q["created_at"] = datetime.utcnow()

    if new_questions:
        await db.questions.insert_many(new_questions)

    resp = {
        "message": f"Successfully generated {len(new_questions)} {selected_source.upper()} questions",
        "count": len(new_questions),
        "source": selected_source,
        "pdf_available": pdf_available,
        "voice_available": voice_available
    }
    if unrelated_warning:
        resp["warning"] = unrelated_warning

    return resp

@router.post("/{question_id}/asked")
async def toggle_question_asked(id: str, question_id: str, current_user: dict = Depends(get_current_user)):
    db = get_database()
    q = await db.questions.find_one({"_id": ObjectId(question_id), "project_id": id})
    if not q:
        raise HTTPException(status_code=404, detail="Question not found")

    new_val = not q.get("asked", False)
    await db.questions.update_one({"_id": ObjectId(question_id)}, {"$set": {"asked": new_val}})
    return {"id": question_id, "asked": new_val}

@router.put("/{question_id}")
async def update_question(
    id: str,
    question_id: str,
    payload: QuestionUpdatePayload,
    current_user: dict = Depends(get_current_user)
):
    if current_user.get("role") == "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Students cannot modify question status or evaluation notes."
        )

    db = get_database()
    q = await db.questions.find_one({"_id": ObjectId(question_id), "project_id": id})
    if not q:
        raise HTTPException(status_code=404, detail="Question not found")

    updates = {}
    if payload.asked is not None:
        updates["asked"] = payload.asked
    if payload.satisfaction is not None:
        updates["satisfaction"] = payload.satisfaction
    if payload.evaluator_note is not None:
        updates["evaluator_note"] = payload.evaluator_note

    if updates:
        await db.questions.update_one({"_id": ObjectId(question_id)}, {"$set": updates})

    return {"message": "Question updated successfully"}

@router.post("/add", response_model=QuestionItem)
async def add_custom_question(id: str, payload: CustomQuestionCreate, current_user: dict = Depends(get_current_user)):
    if current_user.get("role") == "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Students cannot add custom evaluation questions."
        )
    db = get_database()
    doc = {
        "_id": ObjectId(),
        "project_id": id,
        "question": payload.question,
        "category": payload.category,
        "difficulty": payload.difficulty,
        "priority": payload.priority,
        "reason": payload.reason,
        "related_component": payload.related_component,
        "source": f"Evaluator ({current_user.get('name')})",
        "asked": False,
        "created_at": datetime.utcnow()
    }
    await db.questions.insert_one(doc)
    return {
        "id": str(doc["_id"]),
        "project_id": doc["project_id"],
        "question": doc["question"],
        "category": doc["category"],
        "difficulty": doc["difficulty"],
        "priority": doc["priority"],
        "reason": doc["reason"],
        "related_component": doc["related_component"],
        "source": doc["source"],
        "asked": False,
        "created_at": doc["created_at"]
    }
