from fastapi import APIRouter, Depends, HTTPException, status, WebSocket, WebSocketDisconnect, Query
from fastapi.responses import FileResponse
from app.database import get_database
from app.auth.dependencies import get_current_user, is_mentor_or_evaluator, normalize_role, verify_project_access
from app.auth.jwt import decode_access_token
from app.schemas.live_review import (
    CreateLiveReviewSessionRequest,
    InvitationResponseRequest,
    LiveTranscriptChunkRequest,
    QuestionSelectRequest,
    LiveSessionFrameSnapshotRequest,
    QuestionUpdateRequest,
    FollowUpQuestionRequest,
    LiveAnswerEvaluateRequest,
    LiveAnswerOverrideRequest,
    EndLiveSessionRequest,
    UpdateReviewSummaryRequest
)
from app.services.signaling_manager import ws_manager
from app.services.live_question_service import (
    generate_live_mentor_questions,
    generate_live_follow_up_question,
    generate_live_review_summary
)
from app.services.gemini_service import analyze_multimodal_frame
from app.services.answer_evaluation_service import evaluate_student_answer
from app.services.live_ppt_service import analyze_live_transcript_for_slides, build_native_pptx_file
from datetime import datetime
from bson import ObjectId
import uuid
import os
import logging
from typing import Optional, List, Dict, Any

logger = logging.getLogger("uvicorn.error")

router = APIRouter(prefix="/api/live-review", tags=["Mentor-Initiated Live Video Review"])

# ==============================================================================
# 1. SESSION INITIATION & INVITATION (MENTOR INITIATES)
# ==============================================================================

@router.post("/create")
async def create_live_review_session(
    payload: CreateLiveReviewSessionRequest,
    current_user: dict = Depends(get_current_user)
):
    """
    Mentor selects an assigned student and initiates a Live Video Review session.
    Generates a unique session_id and dispatches an invitation to the student.
    """
    caller_id = str(current_user.get("_id") or current_user.get("id"))
    caller_email = current_user.get("email")
    raw_role = current_user.get("role")
    user_role = normalize_role(raw_role)
    
    logger.info(
        f"[LIVE_REVIEW /create TRACE] Caller: ID={caller_id}, Email={caller_email}, "
        f"RawRole='{raw_role}', NormalizedRole='{user_role}', "
        f"ProjectID={payload.project_id}, PayloadStudentID={payload.student_id}"
    )

    if user_role == "student" or not is_mentor_or_evaluator(user_role):
        logger.warning(
            f"[LIVE_REVIEW /create DENIED] Caller ID={caller_id} ({caller_email}) has role='{user_role}' (raw='{raw_role}'). "
            f"Blocked as student or non-mentor."
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Access Denied: Current account '{caller_email}' has role '{raw_role or user_role}'. Live video review sessions can only be initiated by Evaluators/Mentors. Students cannot initiate live review sessions."
        )

    db = get_database()
    proj = await db.projects.find_one({"_id": ObjectId(payload.project_id) if ObjectId.is_valid(payload.project_id) else payload.project_id})
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")

    # Authorization Check: Verify mentor assignment
    # Check all possible mentor fields stored across 7th/8th semester schemas
    user_id_str = str(current_user["_id"])
    assigned_mentor = str(proj.get("assigned_mentor_id") or proj.get("mentor_id") or proj.get("evaluator_id") or "").strip()
    logger.info(f"[LIVE_REVIEW /create TRACE] Proj Assigned Mentor='{assigned_mentor}', CurrentUser ID='{user_id_str}'")
    if assigned_mentor and user_role != "admin" and assigned_mentor != user_id_str:
        logger.warning(
            f"[LIVE_REVIEW /create DENIED] Caller ID={user_id_str} ({caller_email}) is not the assigned mentor ({assigned_mentor}) for project {proj['_id']}."
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Access Denied: You are not the assigned mentor for this project. Assigned mentor ID: {assigned_mentor}"
        )

    student = None
    # 1. Try provided student_id if any
    if payload.student_id:
        student = await db.users.find_one({"_id": ObjectId(payload.student_id) if ObjectId.is_valid(payload.student_id) else payload.student_id})

    # 2. Try project's user_id if student_id not provided or not found
    if not student and proj.get("user_id"):
        uid = proj["user_id"]
        student = await db.users.find_one({"_id": ObjectId(uid) if ObjectId.is_valid(uid) else uid})

    # 3. Try matching by student register_number or email in project document
    if not student:
        proj_student = proj.get("student") or {}
        reg_no = proj_student.get("register_number")
        email = proj_student.get("email")
        if reg_no:
            student = await db.users.find_one({"register_number": reg_no})
        if not student and email:
            student = await db.users.find_one({"email": email})

    if not student:
        # Fallback to create/use a student representation so the session is never blocked
        proj_student = proj.get("student") or {}
        student = {
            "_id": proj.get("user_id") or str(uuid.uuid4().hex[:12]),
            "name": proj_student.get("name") or "Student"
        }

    session_id = f"review_{uuid.uuid4().hex[:12]}"

    session_doc = {
        "session_id": session_id,
        "mentor_id": str(current_user["_id"]),
        "mentor_name": current_user.get("name", "Mentor"),
        "student_id": str(student["_id"]),
        "student_name": student.get("name", "Student"),
        "student_register_number": student.get("register_number") or (proj.get("student") or {}).get("register_number"),
        "student_email": student.get("email") or (proj.get("student") or {}).get("email"),
        "project_id": str(proj["_id"]),
        "project_title": proj.get("title", ""),
        "invitation_status": "pending", # "pending", "accepted", "rejected"
        "session_status": "waiting_acceptance", # "waiting_acceptance", "in_progress", "completed"
        "custom_note": payload.custom_note or "Live engineering defense & oral evaluation",
        "created_at": datetime.utcnow(),
        "started_at": None,
        "ended_at": None,
        "duration_seconds": 0,
        "active_question_id": None
    }

    await db.live_review_sessions.insert_one(session_doc)
    await db.projects.update_one({"_id": proj["_id"]}, {"$set": {"session_id": session_id}})

    return {
        "success": True,
        "message": f"Live review invitation created for {student.get('name')}.",
        "id": session_id,
        "session_id": session_id,
        "invitation_status": "pending"
    }

@router.get("/student/invitations")
async def get_student_pending_invitations(current_user: dict = Depends(get_current_user)):
    """Allows student to poll or retrieve pending live review invitations from their mentor."""
    db = get_database()
    student_id = str(current_user["_id"])
    student_reg = current_user.get("register_number")
    student_email = current_user.get("email")

    query_conditions = [{"student_id": student_id}]
    if student_reg:
        query_conditions.append({"student_register_number": student_reg})
    if student_email:
        query_conditions.append({"student_email": student_email})

    cursor = db.live_review_sessions.find({
        "$or": query_conditions,
        "invitation_status": "pending"
    }).sort("created_at", -1)

    invitations = []
    async for doc in cursor:
        invitations.append({
            "id": doc["session_id"],
            "session_id": doc["session_id"],
            "mentor_id": doc.get("mentor_id"),
            "mentor_name": doc.get("mentor_name", "Assigned Faculty Mentor"),
            "project_id": doc.get("project_id"),
            "project_title": doc.get("project_title", "Your Academic Project"),
            "custom_note": doc.get("custom_note", ""),
            "invitation_status": doc.get("invitation_status", "pending"),
            "created_at": doc.get("created_at")
        })
    return invitations

@router.post("/{session_id}/respond")
async def respond_to_invitation(
    session_id: str,
    payload: InvitationResponseRequest,
    current_user: dict = Depends(get_current_user)
):
    """Student accepts or declines the mentor's live review invitation."""
    db = get_database()
    session = await db.live_review_sessions.find_one({"session_id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Review session not found.")

    user_id_str = str(current_user["_id"])
    user_reg = current_user.get("register_number")
    user_email = current_user.get("email")

    is_authorized = (
        session["student_id"] == user_id_str or
        session.get("student_register_number") == user_reg or
        session.get("student_email") == user_email or
        current_user.get("role") in ["admin", "evaluator"]
    )

    if not is_authorized:
        raise HTTPException(status_code=403, detail="You are not authorized for this session.")

    resp = (payload.response or payload.status or "").lower()
    new_status = "accepted" if resp == "accepted" else "rejected"
    session_status = "in_progress" if new_status == "accepted" else "cancelled"

    update_doc = {
        "invitation_status": new_status,
        "session_status": session_status,
        "rejection_reason": payload.rejection_reason if new_status == "rejected" else None,
        "updated_at": datetime.utcnow()
    }
    if new_status == "accepted":
        update_doc["started_at"] = datetime.utcnow()

    await db.live_review_sessions.update_one({"session_id": session_id}, {"$set": update_doc})

    # Broadcast invitation response to mentor via WebSocket
    await ws_manager.broadcast_to_room(
        session_id,
        {
            "type": "invitation-response",
            "session_id": session_id,
            "status": new_status,
            "student_name": current_user.get("name")
        }
    )

    return {
        "success": True,
        "session_id": session_id,
        "invitation_status": new_status,
        "session_status": session_status
    }

@router.get("/{session_id}/details")
async def get_session_details(session_id: str, current_user: dict = Depends(get_current_user)):
    """Retrieves session metadata, checking role permissions."""
    db = get_database()
    session = await db.live_review_sessions.find_one({"session_id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Review session not found.")

    uid = str(current_user["_id"])
    user_reg = current_user.get("register_number")
    user_email = current_user.get("email")

    is_authorized = (
        uid == session["mentor_id"] or
        uid == session["student_id"] or
        (user_reg and session.get("student_register_number") == user_reg) or
        (user_email and session.get("student_email") == user_email) or
        current_user.get("role") in ["admin", "evaluator"]
    )

    if not is_authorized:
        raise HTTPException(status_code=403, detail="Not authorized to access this session.")

    return {
        "session_id": session["session_id"],
        "mentor_id": session["mentor_id"],
        "mentor_name": session.get("mentor_name"),
        "student_id": session["student_id"],
        "student_name": session.get("student_name"),
        "project_id": session["project_id"],
        "project_title": session.get("project_title"),
        "invitation_status": session.get("invitation_status"),
        "session_status": session.get("session_status"),
        "started_at": session.get("started_at"),
        "active_question_id": session.get("active_question_id")
    }


# ==============================================================================
# 2. WEBRTC & WEBSOCKET SIGNALING GATEWAY
# ==============================================================================

@router.websocket("/ws/{session_id}")
async def websocket_signaling_endpoint(
    websocket: WebSocket,
    session_id: str,
    token: Optional[str] = Query(None)
):
    """
    FastAPI WebSocket Signaling Gateway for WebRTC audio/video and screen share.
    Exchanges SDP offers, answers, ICE candidates, and real-time audio chunk transcripts.
    """
    if not token:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    payload = decode_access_token(token)
    if not payload:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    user_id = payload.get("sub")
    role = payload.get("role", "student")

    await ws_manager.connect(websocket, session_id, user_id, role)
    try:
        while True:
            data = await websocket.receive_json()
            msg_type = data.get("type")

            # Route WebRTC signaling messages between peer mentor and peer student
            if msg_type in ["offer", "answer", "candidate", "screen-share-toggle"]:
                await ws_manager.broadcast_to_room(session_id, data, exclude_ws=websocket)

            elif msg_type == "ping":
                await websocket.send_json({"type": "pong"})

    except WebSocketDisconnect:
        ws_manager.disconnect(websocket, session_id)
        await ws_manager.broadcast_to_room(session_id, {
            "type": "participant-left",
            "user_id": user_id,
            "role": role
        })
    except Exception as e:
        logger.warning(f"WebSocket signaling error: {e}")
        ws_manager.disconnect(websocket, session_id)


# ==============================================================================
# 3. REAL-TIME SPEECH TRANSCRIPTION & MENTOR-ONLY AI QUESTION GENERATION
# ==============================================================================

@router.post("/{session_id}/transcribe-chunk")
async def add_transcript_chunk(
    session_id: str,
    payload: LiveTranscriptChunkRequest,
    current_user: dict = Depends(get_current_user)
):
    """
    Captures live spoken chunk from student or mentor, attaches timestamp,
    saves to database, and relays transcript event strictly to mentor.
    """
    db = get_database()
    session = await db.live_review_sessions.find_one({"session_id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Review session not found.")

    text = (payload.transcript_text or "").strip()
    if not text:
        return {"success": True, "skipped": True}

    chunk_doc = {
        "session_id": session_id,
        "speaker_id": str(current_user["_id"]),
        "speaker_role": payload.speaker_role,
        "transcript_text": text,
        "timestamp_seconds": payload.timestamp_seconds,
        "created_at": datetime.utcnow()
    }
    await db.live_transcripts.insert_one(chunk_doc)

    # Broadcast transcript update exclusively to Mentor
    await ws_manager.send_to_role(
        session_id,
        "evaluator",
        {
            "type": "live-transcript-update",
            "speaker_role": payload.speaker_role,
            "text": text,
            "timestamp_seconds": payload.timestamp_seconds
        }
    )

    return {"success": True, "text": text, "timestamp": payload.timestamp_seconds}

@router.post("/{session_id}/frame-snapshot")
async def capture_live_review_frame(
    session_id: str,
    payload: LiveSessionFrameSnapshotRequest,
    current_user: dict = Depends(get_current_user)
):
    """
    Ingests video/screen-share frame snapshots during the live review session.
    Analyzes visual code, system diagrams, or application UI for multimodal questions.
    """
    db = get_database()
    session = await db.live_review_sessions.find_one({"session_id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Review session not found.")

    analysis = analyze_multimodal_frame(
        payload.frame_base64,
        mime_type="image/jpeg",
        context_text=payload.context_note or ""
    )

    frame_record = {
        "session_id": session_id,
        "project_id": session.get("project_id"),
        "timestamp_seconds": payload.timestamp_seconds,
        "detected_type": analysis.get("detected_type", "Demonstration Screen"),
        "has_diagram": analysis.get("has_diagram", False),
        "summary": analysis.get("summary", ""),
        "technical_elements": analysis.get("technical_elements", []),
        "captured_at": datetime.utcnow()
    }

    await db.live_review_sessions.update_one(
        {"session_id": session_id},
        {"$push": {"frames": frame_record}}
    )

    return {
        "success": True,
        "frame_analysis": frame_record
    }

@router.post("/{session_id}/generate-questions")
async def generate_questions_for_mentor(
    session_id: str,
    current_user: dict = Depends(get_current_user)
):
    """
    STRICT VISIBILITY RULE: Mentor only!
    Multimodal Question Generation Engine:
    Synthesizes and correlates:
    1. Uploaded PDF Project Report (with page citations)
    2. Uploaded PPT/PPTX Slides (with slide references)
    3. Live Voice Transcript (with timestamps)
    4. Screen-Sharing & Video Demonstration Frames (with timestamps)
    5. Registered Project Baseline & Technical Details

    Generates categorized questions across Technical, Implementation, Algorithm, Database,
    Architecture, Testing, Critical-Thinking, Video-Based, and Cross-Source categories.
    """
    if current_user.get("role") == "student":
        raise HTTPException(status_code=403, detail="Students are not authorized to access evaluator question formulations.")

    db = get_database()
    session = await db.live_review_sessions.find_one({"session_id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Review session not found.")

    proj = await db.projects.find_one({"_id": ObjectId(session["project_id"]) if ObjectId.is_valid(session["project_id"]) else session["project_id"]})
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")

    # Fetch PDF report text if available
    pdf_text = ""
    pdf_file = await db.project_files.find_one({"project_id": session["project_id"], "file_type": "pdf"})
    if pdf_file:
        pdf_text = pdf_file.get("extracted_text", "")

    # Fetch PPT slide text if available
    ppt_text = ""
    ppt_file = await db.project_files.find_one({"project_id": session["project_id"], "file_type": {"$in": ["ppt", "pptx", "presentation"]}})
    if ppt_file:
        ppt_text = ppt_file.get("extracted_text", "")

    # Fetch recent transcripts
    cursor = db.live_transcripts.find({"session_id": session_id}).sort("timestamp_seconds", 1)
    transcripts = [t async for t in cursor]
    full_transcript = " ".join([t.get("transcript_text", "") for t in transcripts])
    latest_chunk = transcripts[-1].get("transcript_text", "") if transcripts else ""

    # Fetch captured video/screen demonstration frames
    video_frames = session.get("frames", [])
    if not video_frames:
        # Check if frames are stored in live_sessions for this project
        alt_session = await db.live_sessions.find_one({"project_id": session["project_id"]})
        if alt_session and alt_session.get("frames"):
            video_frames = alt_session.get("frames", [])

    # Fetch existing questions to avoid duplicates
    existing_cursor = db.live_generated_questions.find({"session_id": session_id})
    existing_qs = [q.get("question_text", "") async for q in existing_cursor]

    generated_items = generate_live_mentor_questions(
        project_profile=proj,
        pdf_text=pdf_text,
        ppt_text=ppt_text,
        current_transcript=full_transcript,
        recent_speech_chunk=latest_chunk,
        video_demonstrations=video_frames,
        existing_questions=existing_qs
    )

    saved_questions = []
    for item in generated_items:
        q_doc = {
            "session_id": session_id,
            "project_id": session["project_id"],
            "question_id": item.get("question_id") or str(uuid.uuid4())[:8],
            "question_text": item.get("question_text"),
            "category": item.get("category", "Technical Questions"),
            "difficulty": item.get("difficulty", "Medium"),
            "source": item.get("source", "Combined"),
            "source_reference": item.get("source_reference", "Cross-Source Synthesis"),
            "supporting_evidence": item.get("supporting_evidence", "Cross-modal project analysis"),
            "reason": item.get("reason", "Evaluate implementation and technical depth"),
            "expected_answer_points": item.get("expected_answer_points", []),
            "status": "suggested", # "suggested", "asked", "rejected"
            "created_at": datetime.utcnow()
        }
        res = await db.live_generated_questions.insert_one(q_doc)
        q_doc["id"] = str(res.inserted_id)
        saved_questions.append(q_doc)

    return {
        "success": True,
        "questions_count": len(saved_questions),
        "questions": saved_questions
    }

@router.get("/{session_id}/questions")
async def get_live_session_questions(
    session_id: str,
    current_user: dict = Depends(get_current_user)
):
    """
    STRICT VISIBILITY RULE: Mentor only!
    Returns all generated questions with rich multimodal metadata.
    """
    if current_user.get("role") == "student":
        raise HTTPException(status_code=403, detail="Students cannot inspect evaluator live questions.")

    db = get_database()
    cursor = db.live_generated_questions.find({"session_id": session_id}).sort("created_at", 1)
    questions = []
    async for q in cursor:
        questions.append({
            "id": str(q["_id"]),
            "question_id": q.get("question_id") or str(q["_id"]),
            "question_text": q.get("question_text"),
            "category": q.get("category", "Technical Questions"),
            "difficulty": q.get("difficulty", "Medium"),
            "source": q.get("source", "Combined"),
            "source_reference": q.get("source_reference", "Cross-Source Synthesis"),
            "supporting_evidence": q.get("supporting_evidence", ""),
            "reason": q.get("reason", ""),
            "expected_answer_points": q.get("expected_answer_points", []),
            "status": q.get("status", "suggested"),
            "parent_question_id": q.get("parent_question_id")
        })
    return questions

@router.put("/{session_id}/questions/{question_id}")
async def update_live_session_question(
    session_id: str,
    question_id: str,
    payload: QuestionUpdateRequest,
    current_user: dict = Depends(get_current_user)
):
    """Mentor edits question text or expected answer points before asking."""
    if current_user.get("role") == "student":
        raise HTTPException(status_code=403, detail="Unauthorized")

    db = get_database()
    update_data = {}
    if payload.question_text is not None:
        update_data["question_text"] = payload.question_text
    if payload.category is not None:
        update_data["category"] = payload.category
    if payload.expected_answer_points is not None:
        update_data["expected_answer_points"] = payload.expected_answer_points

    if update_data:
        q_filter = {"_id": ObjectId(question_id)} if ObjectId.is_valid(question_id) else {"_id": question_id}
        await db.live_generated_questions.update_one(q_filter, {"$set": update_data})

    return {"success": True, "updated": update_data}

@router.post("/{session_id}/questions/{question_id}/reject")
async def reject_live_session_question(
    session_id: str,
    question_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Mentor rejects a question so it is archived from the active recommendation feed."""
    if current_user.get("role") == "student":
        raise HTTPException(status_code=403, detail="Unauthorized")

    db = get_database()
    q_filter = {"_id": ObjectId(question_id)} if ObjectId.is_valid(question_id) else {"_id": question_id}
    await db.live_generated_questions.update_one(q_filter, {"$set": {"status": "rejected"}})

    return {"success": True, "status": "rejected"}

@router.post("/{session_id}/questions/{question_id}/follow-up")
async def generate_follow_up_question_endpoint(
    session_id: str,
    question_id: str,
    payload: FollowUpQuestionRequest,
    current_user: dict = Depends(get_current_user)
):
    """Generates a targeted follow-up question when student answers partially or incorrectly."""
    if current_user.get("role") == "student":
        raise HTTPException(status_code=403, detail="Unauthorized")

    db = get_database()
    session = await db.live_review_sessions.find_one({"session_id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Review session not found.")

    proj = await db.projects.find_one({"_id": ObjectId(session["project_id"]) if ObjectId.is_valid(session["project_id"]) else session["project_id"]})

    q_filter = {"_id": ObjectId(question_id)} if ObjectId.is_valid(question_id) else {"_id": question_id}
    parent_q = await db.live_generated_questions.find_one(q_filter)
    if not parent_q:
        raise HTTPException(status_code=404, detail="Parent question not found.")

    follow_up_item = generate_live_follow_up_question(
        parent_question=parent_q,
        student_answer_text=payload.student_answer_text or "",
        classification=payload.classification or "Partially Correct",
        project_profile=proj or {}
    )

    q_doc = {
        "session_id": session_id,
        "project_id": session["project_id"],
        "question_id": follow_up_item.get("question_id") or str(uuid.uuid4())[:8],
        "parent_question_id": question_id,
        "question_text": follow_up_item.get("question_text"),
        "category": "Follow-Up Questions",
        "difficulty": follow_up_item.get("difficulty", "Hard"),
        "source": follow_up_item.get("source", "Voice"),
        "source_reference": follow_up_item.get("source_reference", "Follow-up Probe"),
        "supporting_evidence": follow_up_item.get("supporting_evidence", "Follow-up to student response"),
        "reason": follow_up_item.get("reason", "Probe deeper into missing concept"),
        "expected_answer_points": follow_up_item.get("expected_answer_points", []),
        "status": "suggested",
        "created_at": datetime.utcnow()
    }
    res = await db.live_generated_questions.insert_one(q_doc)
    q_doc["id"] = str(res.inserted_id)

    return {"success": True, "question": q_doc}

@router.post("/{session_id}/select-question")
async def select_active_question(
    session_id: str,
    payload: QuestionSelectRequest,
    current_user: dict = Depends(get_current_user)
):
    """Mentor selects which question is currently being asked verbally to the student."""
    if current_user.get("role") == "student":
        raise HTTPException(status_code=403, detail="Unauthorized")

    db = get_database()
    await db.live_review_sessions.update_one(
        {"session_id": session_id},
        {"$set": {"active_question_id": payload.question_id}}
    )

    # Mark question as asked
    await db.live_generated_questions.update_one(
        {"_id": ObjectId(payload.question_id) if ObjectId.is_valid(payload.question_id) else payload.question_id},
        {"$set": {"status": "asked", "asked_at": datetime.utcnow()}}
    )

    return {"success": True, "active_question_id": payload.question_id}


# ==============================================================================
# 4. REAL-TIME SPONSORED ANSWER EVALUATION (MENTOR ONLY)
# ==============================================================================

@router.post("/{session_id}/evaluate-answer")
async def evaluate_live_spoken_answer(
    session_id: str,
    payload: LiveAnswerEvaluateRequest,
    current_user: dict = Depends(get_current_user)
):
    """
    STRICT VISIBILITY RULE: Evaluates student's spoken response against project specifications.
    Visible exclusively on the Mentor dashboard.
    """
    if current_user.get("role") == "student":
        raise HTTPException(status_code=403, detail="Students cannot trigger answer evaluations.")

    db = get_database()
    session = await db.live_review_sessions.find_one({"session_id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Review session not found.")

    proj = await db.projects.find_one({"_id": ObjectId(session["project_id"]) if ObjectId.is_valid(session["project_id"]) else session["project_id"]})
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")

    q = await db.live_generated_questions.find_one({"_id": ObjectId(payload.question_id) if ObjectId.is_valid(payload.question_id) else payload.question_id})
    if not q:
        raise HTTPException(status_code=404, detail="Question not found.")

    # PDF reference text
    pdf_text = ""
    pdf_file = await db.project_files.find_one({"project_id": session["project_id"], "file_type": "pdf"})
    if pdf_file:
        pdf_text = pdf_file.get("extracted_text", "")

    eval_result = evaluate_student_answer(
        question_text=q.get("question_text", ""),
        student_answer=payload.spoken_answer_text,
        project_details=proj,
        pdf_context=pdf_text
    )

    answer_record = {
        "session_id": session_id,
        "question_id": payload.question_id,
        "student_id": session["student_id"],
        "spoken_text": payload.spoken_answer_text,
        "timestamp_seconds": payload.timestamp_seconds,
        "classification": eval_result.get("classification"),
        "final_classification": eval_result.get("classification"),
        "present_concepts": eval_result.get("present_concepts", []),
        "missing_concepts": eval_result.get("missing_concepts", []),
        "incorrect_concepts": eval_result.get("incorrect_concepts", []),
        "ai_explanation": eval_result.get("explanation"),
        "mentor_tip": eval_result.get("mentor_tip"),
        "mentor_verified": False,
        "evaluated_at": datetime.utcnow()
    }

    res = await db.live_student_answers.insert_one(answer_record)
    answer_record["id"] = str(res.inserted_id)

    return {
        "success": True,
        "evaluation": answer_record
    }

@router.put("/{session_id}/answers/{answer_id}/override")
async def override_answer_evaluation(
    session_id: str,
    answer_id: str,
    payload: LiveAnswerOverrideRequest,
    current_user: dict = Depends(get_current_user)
):
    """Allows mentor to manually verify, adjust classification, and provide feedback."""
    if current_user.get("role") == "student":
        raise HTTPException(status_code=403, detail="Unauthorized")

    db = get_database()
    q_filter = {"_id": ObjectId(answer_id)} if ObjectId.is_valid(answer_id) else {"_id": answer_id}
    await db.live_student_answers.update_one(
        q_filter,
        {"$set": {
            "final_classification": payload.classification,
            "mentor_feedback": payload.mentor_feedback,
            "mentor_override_reason": payload.override_reason,
            "mentor_verified": True,
            "verified_at": datetime.utcnow()
        }}
    )

    return {"success": True, "final_classification": payload.classification}

@router.get("/{session_id}/answers")
async def get_live_session_answers(
    session_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Retrieves all evaluated answers for this session (Mentor Only)."""
    if current_user.get("role") == "student":
        raise HTTPException(status_code=403, detail="Unauthorized")

    db = get_database()
    cursor = db.live_student_answers.find({"session_id": session_id}).sort("evaluated_at", 1)
    answers = []
    async for a in cursor:
        answers.append({
            "id": str(a["_id"]),
            "question_id": a.get("question_id"),
            "spoken_text": a.get("spoken_text"),
            "classification": a.get("final_classification") or a.get("classification"),
            "present_concepts": a.get("present_concepts", []),
            "missing_concepts": a.get("missing_concepts", []),
            "incorrect_concepts": a.get("incorrect_concepts", []),
            "ai_explanation": a.get("ai_explanation"),
            "mentor_tip": a.get("mentor_tip"),
            "mentor_verified": a.get("mentor_verified", False)
        })
    return answers


# ==============================================================================
# 5. END SESSION & STRUCTURED REVIEW SUMMARY
# ==============================================================================

@router.post("/{session_id}/end")
async def end_live_review_session(
    session_id: str,
    payload: EndLiveSessionRequest,
    current_user: dict = Depends(get_current_user)
):
    """Mentor completes the session; triggers automatic review summary synthesis."""
    if current_user.get("role") == "student":
        raise HTTPException(status_code=403, detail="Only the mentor can terminate the review session.")

    db = get_database()
    session = await db.live_review_sessions.find_one({"session_id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Review session not found.")

    proj = await db.projects.find_one({"_id": ObjectId(session["project_id"]) if ObjectId.is_valid(session["project_id"]) else session["project_id"]})

    # Fetch transcripts, questions, and answers
    transcripts = [t async for t in db.live_transcripts.find({"session_id": session_id}).sort("timestamp_seconds", 1)]
    questions = [q async for q in db.live_generated_questions.find({"session_id": session_id, "status": "asked"})]
    answers = [a async for a in db.live_student_answers.find({"session_id": session_id})]

    summary_data = generate_live_review_summary(
        project_profile=proj or {},
        session_data={"duration_seconds": payload.duration_seconds},
        transcripts=transcripts,
        questions_asked=questions,
        student_answers=answers
    )

    summary_doc = {
        "session_id": session_id,
        "project_id": session["project_id"],
        "mentor_id": session["mentor_id"],
        "student_id": session["student_id"],
        "duration_seconds": payload.duration_seconds,
        "topics_discussed": summary_data.get("topics_discussed", []),
        "strengths": summary_data.get("strengths", []),
        "weaknesses": summary_data.get("weaknesses", []),
        "areas_for_improvement": summary_data.get("areas_for_improvement", []),
        "summary_markdown": summary_data.get("summary_markdown", ""),
        "mentor_feedback": summary_data.get("mentor_feedback_suggestion", ""),
        "final_status": "Approved",
        "created_at": datetime.utcnow()
    }

    await db.live_review_summaries.update_one(
        {"session_id": session_id},
        {"$set": summary_doc},
        upsert=True
    )

    await db.live_review_sessions.update_one(
        {"session_id": session_id},
        {"$set": {
            "session_status": "completed",
            "duration_seconds": payload.duration_seconds,
            "ended_at": datetime.utcnow()
        }}
    )

    # Automatically generate and save final PPTX on session end
    try:
        pdf_text = ""
        pdf_file = await db.project_files.find_one({"project_id": session["project_id"], "file_type": "pdf"})
        if pdf_file:
            pdf_text = pdf_file.get("extracted_text", "")

        ppt_text = ""
        ppt_file = await db.project_files.find_one({"project_id": session["project_id"], "file_type": {"$in": ["ppt", "pptx", "presentation"]}})
        if ppt_file:
            ppt_text = ppt_file.get("extracted_text", "")

        slide_deck = analyze_live_transcript_for_slides(
            project_profile=proj or {},
            transcripts=transcripts,
            pdf_context=pdf_text,
            ppt_context=ppt_text,
            q_and_a_data=answers
        )
        filename = f"live_defense_{session_id}.pptx"
        output_filepath = os.path.join(PPT_UPLOAD_DIR, filename)
        build_native_pptx_file(slide_deck, output_filepath)

        existing_ppt = await db.live_ppt_presentations.find_one({"session_id": session_id})
        presentation_id = existing_ppt.get("presentation_id") if existing_ppt and existing_ppt.get("presentation_id") else str(uuid.uuid4())

        await db.live_ppt_presentations.update_one(
            {"session_id": session_id},
            {"$set": {
                "presentation_id": presentation_id,
                "session_id": session_id,
                "project_id": session["project_id"],
                "student_id": session["student_id"],
                "mentor_id": session["mentor_id"],
                "title": slide_deck.get("presentation_title") or session.get("project_title", "Project Defense"),
                "status": "Final PPT Generated",
                "slide_count": len(slide_deck.get("slides", [])),
                "slides": slide_deck.get("slides", []),
                "pptx_file_path": output_filepath,
                "file_reference": output_filepath,
                "filename": filename,
                "updated_at": datetime.utcnow()
            }, "$setOnInsert": {"created_at": datetime.utcnow()}},
            upsert=True
        )
    except Exception as ppt_err:
        logger.warning(f"Auto PPT generation on session end encountered error: {ppt_err}")

    # Broadcast session ended to student & mentor
    await ws_manager.broadcast_to_room(session_id, {"type": "session-ended", "session_id": session_id})

    return {
        "success": True,
        "message": "Review session completed, summary synthesized, and PPT notes generated.",
        "summary": summary_doc
    }

PPT_UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "uploads", "live_ppt")
os.makedirs(PPT_UPLOAD_DIR, exist_ok=True)

async def _assert_mentor_access(current_user: dict, session: dict, db=None):
    """Enforces strict role, mentor identity, and project assignment check. Rejects students with 403."""
    if current_user.get("role") == "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied: Generated PPT review notes and presentation assets are accessible exclusively to the Faculty Mentor."
        )
    uid = str(current_user["_id"])
    if uid != session.get("mentor_id") and current_user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access Denied: You are not the assigned mentor for this live review session."
        )
    if db is not None:
        proj_id = session.get("project_id")
        if proj_id:
            proj = await db.projects.find_one({"_id": ObjectId(proj_id) if ObjectId.is_valid(proj_id) else proj_id})
            if proj:
                proj_mentor = str(proj.get("assigned_mentor_id") or proj.get("mentor_id") or "")
                if proj_mentor and proj_mentor != uid and current_user.get("role") != "admin":
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN,
                        detail="Access Denied: You are not the assigned mentor for this project."
                    )

@router.get("/{session_id}/summary")
async def get_live_review_summary(
    session_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Retrieves session summary (Mentor can view & edit). Student access is strictly forbidden."""
    db = get_database()
    session = await db.live_review_sessions.find_one({"session_id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Review session not found.")
    await _assert_mentor_access(current_user, session, db)

    summary = await db.live_review_summaries.find_one({"session_id": session_id})
    if not summary:
        raise HTTPException(status_code=404, detail="Review summary not found.")

    return {
        "session_id": summary["session_id"],
        "duration_seconds": summary.get("duration_seconds", 0),
        "topics_discussed": summary.get("topics_discussed", []),
        "strengths": summary.get("strengths", []),
        "weaknesses": summary.get("weaknesses", []),
        "areas_for_improvement": summary.get("areas_for_improvement", []),
        "summary_markdown": summary.get("summary_markdown", ""),
        "mentor_feedback": summary.get("mentor_feedback", ""),
        "final_status": summary.get("final_status", "Approved")
    }

@router.put("/{session_id}/summary")
async def update_live_review_summary(
    session_id: str,
    payload: UpdateReviewSummaryRequest,
    current_user: dict = Depends(get_current_user)
):
    """Allows mentor to edit and finalize the official review summary."""
    db = get_database()
    session = await db.live_review_sessions.find_one({"session_id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Review session not found.")
    await _assert_mentor_access(current_user, session, db)

    await db.live_review_summaries.update_one(
        {"session_id": session_id},
        {"$set": {
            "summary_markdown": payload.summary_markdown,
            "topics_discussed": payload.topics_discussed,
            "strengths": payload.strengths,
            "weaknesses": payload.weaknesses,
            "mentor_feedback": payload.mentor_feedback,
            "final_status": payload.final_status,
            "updated_at": datetime.utcnow()
        }}
    )

    return {"success": True, "message": "Review summary finalized by mentor."}


# ==============================================================================
# 6. FEATURE: AUTOMATIC TWO-SLIDE PPT REVIEW NOTES (MENTOR EXCLUSIVE)
# ==============================================================================


@router.post("/{session_id}/notes/analyze")
async def analyze_notes_draft(
    session_id: str,
    current_user: dict = Depends(get_current_user)
):
    """
    Incremental draft generator: reads transcripts accumulated so far,
    updates structured slide deck in database, and notifies mentor via WebSocket.
    """
    db = get_database()
    session = await db.live_review_sessions.find_one({"session_id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Review session not found.")
    await _assert_mentor_access(current_user, session, db)

    proj = await db.projects.find_one({"_id": ObjectId(session["project_id"]) if ObjectId.is_valid(session["project_id"]) else session["project_id"]})
    transcripts = [t async for t in db.live_transcripts.find({"session_id": session_id}).sort("timestamp_seconds", 1)]

    # PDF and PPT reference if available
    pdf_text = ""
    pdf_file = await db.project_files.find_one({"project_id": session["project_id"], "file_type": "pdf"})
    if pdf_file:
        pdf_text = pdf_file.get("extracted_text", "")

    ppt_text = ""
    ppt_file = await db.project_files.find_one({"project_id": session["project_id"], "file_type": {"$in": ["ppt", "pptx", "presentation"]}})
    if ppt_file:
        ppt_text = ppt_file.get("extracted_text", "")

    answers = [a async for a in db.live_student_answers.find({"session_id": session_id})]

    status_str = "Processing Discussion" if transcripts else "Waiting for Transcript"
    slide_deck = analyze_live_transcript_for_slides(
        project_profile=proj or {},
        transcripts=transcripts,
        pdf_context=pdf_text,
        ppt_context=ppt_text,
        q_and_a_data=answers
    )

    existing_ppt = await db.live_ppt_presentations.find_one({"session_id": session_id})
    presentation_id = existing_ppt.get("presentation_id") if existing_ppt and existing_ppt.get("presentation_id") else str(uuid.uuid4())

    ppt_doc = {
        "presentation_id": presentation_id,
        "session_id": session_id,
        "project_id": session["project_id"],
        "student_id": session["student_id"],
        "mentor_id": session["mentor_id"],
        "title": slide_deck.get("presentation_title") or session.get("project_title", "Project Defense"),
        "status": "Draft Ready" if transcripts else "Waiting for Transcript",
        "slide_count": len(slide_deck.get("slides", [])),
        "slides": slide_deck.get("slides", []),
        "pptx_file_path": existing_ppt.get("pptx_file_path") if existing_ppt else None,
        "file_reference": existing_ppt.get("pptx_file_path") if existing_ppt else None,
        "filename": existing_ppt.get("filename") if existing_ppt else None,
        "updated_at": datetime.utcnow()
    }

    await db.live_ppt_presentations.update_one(
        {"session_id": session_id},
        {"$set": ppt_doc, "$setOnInsert": {"created_at": datetime.utcnow()}},
        upsert=True
    )

    # Relay PPT status update strictly to mentor
    await ws_manager.send_to_role(
        session_id,
        "evaluator",
        {
            "type": "ppt-status-update",
            "status": ppt_doc["status"],
            "slide_count": ppt_doc["slide_count"]
        }
    )

    return {"success": True, "status": ppt_doc["status"], "slide_count": ppt_doc["slide_count"]}


@router.get("/{session_id}/notes/status")
async def get_notes_status(
    session_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Returns the current PPT generation status (Mentor Exclusive)."""
    db = get_database()
    session = await db.live_review_sessions.find_one({"session_id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Review session not found.")
    await _assert_mentor_access(current_user, session, db)

    ppt = await db.live_ppt_presentations.find_one({"session_id": session_id})
    if not ppt:
        t_count = await db.live_transcripts.count_documents({"session_id": session_id})
        return {
            "session_id": session_id,
            "status": "Processing Discussion" if t_count > 0 else "Waiting for Transcript",
            "slide_count": 0,
            "has_file": False
        }

    return {
        "presentation_id": ppt.get("presentation_id"),
        "session_id": session_id,
        "status": ppt.get("status", "Waiting for Transcript"),
        "slide_count": ppt.get("slide_count", len(ppt.get("slides", []))),
        "has_file": bool(ppt.get("pptx_file_path") and os.path.exists(ppt.get("pptx_file_path"))),
        "updated_at": ppt.get("updated_at")
    }


@router.get("/{session_id}/notes/preview")
async def get_notes_preview(
    session_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Returns slide outline, bullet points, and diagram proposals for mentor preview."""
    db = get_database()
    session = await db.live_review_sessions.find_one({"session_id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Review session not found.")
    await _assert_mentor_access(current_user, session, db)

    ppt = await db.live_ppt_presentations.find_one({"session_id": session_id})
    if not ppt:
        # Generate on the fly if needed
        proj = await db.projects.find_one({"_id": ObjectId(session["project_id"]) if ObjectId.is_valid(session["project_id"]) else session["project_id"]})
        transcripts = [t async for t in db.live_transcripts.find({"session_id": session_id}).sort("timestamp_seconds", 1)]
        pdf_text = ""
        pdf_file = await db.project_files.find_one({"project_id": session["project_id"], "file_type": "pdf"})
        if pdf_file:
            pdf_text = pdf_file.get("extracted_text", "")
        ppt_text = ""
        ppt_file = await db.project_files.find_one({"project_id": session["project_id"], "file_type": {"$in": ["ppt", "pptx", "presentation"]}})
        if ppt_file:
            ppt_text = ppt_file.get("extracted_text", "")
        answers = [a async for a in db.live_student_answers.find({"session_id": session_id})]
        deck = analyze_live_transcript_for_slides(
            project_profile=proj or {},
            transcripts=transcripts,
            pdf_context=pdf_text,
            ppt_context=ppt_text,
            q_and_a_data=answers
        )
        return {
            "session_id": session_id,
            "title": deck.get("presentation_title"),
            "status": "Draft Ready",
            "slides": deck.get("slides", []),
            "slide_count": len(deck.get("slides", []))
        }

    return {
        "presentation_id": ppt.get("presentation_id"),
        "session_id": session_id,
        "title": ppt.get("title"),
        "status": ppt.get("status"),
        "slides": ppt.get("slides", []),
        "slide_count": ppt.get("slide_count", len(ppt.get("slides", []))),
        "has_file": bool(ppt.get("pptx_file_path") and os.path.exists(ppt.get("pptx_file_path")))
    }


@router.post("/{session_id}/notes/finalize")
async def finalize_live_ppt(
    session_id: str,
    current_user: dict = Depends(get_current_user)
):
    """
    Finalizes the PPT presentation: performs comprehensive analysis,
    embeds native diagrams, builds the .pptx file, and stores it securely.
    """
    db = get_database()
    session = await db.live_review_sessions.find_one({"session_id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Review session not found.")
    await _assert_mentor_access(current_user, session, db)

    proj = await db.projects.find_one({"_id": ObjectId(session["project_id"]) if ObjectId.is_valid(session["project_id"]) else session["project_id"]})
    transcripts = [t async for t in db.live_transcripts.find({"session_id": session_id}).sort("timestamp_seconds", 1)]

    # Fetch PDF and PPT context
    pdf_text = ""
    pdf_file = await db.project_files.find_one({"project_id": session["project_id"], "file_type": "pdf"})
    if pdf_file:
        pdf_text = pdf_file.get("extracted_text", "")

    ppt_text = ""
    ppt_file = await db.project_files.find_one({"project_id": session["project_id"], "file_type": {"$in": ["ppt", "pptx", "presentation"]}})
    if ppt_file:
        ppt_text = ppt_file.get("extracted_text", "")

    answers = [a async for a in db.live_student_answers.find({"session_id": session_id})]

    # Perform final content analysis
    slide_deck = analyze_live_transcript_for_slides(
        project_profile=proj or {},
        transcripts=transcripts,
        pdf_context=pdf_text,
        ppt_context=ppt_text,
        q_and_a_data=answers
    )

    # File path
    filename = f"live_defense_{session_id}.pptx"
    output_filepath = os.path.join(PPT_UPLOAD_DIR, filename)

    try:
        build_native_pptx_file(slide_deck, output_filepath)
    except Exception as e:
        logger.error(f"Failed to generate PPTX file: {e}")
        raise HTTPException(status_code=500, detail=f"PPT file generation failed: {str(e)}")

    existing_ppt = await db.live_ppt_presentations.find_one({"session_id": session_id})
    presentation_id = existing_ppt.get("presentation_id") if existing_ppt and existing_ppt.get("presentation_id") else str(uuid.uuid4())

    ppt_doc = {
        "presentation_id": presentation_id,
        "session_id": session_id,
        "project_id": session["project_id"],
        "student_id": session["student_id"],
        "mentor_id": session["mentor_id"],
        "title": slide_deck.get("presentation_title") or session.get("project_title", "Project Defense"),
        "status": "Final PPT Generated",
        "slide_count": len(slide_deck.get("slides", [])),
        "slides": slide_deck.get("slides", []),
        "pptx_file_path": output_filepath,
        "file_reference": output_filepath,
        "filename": filename,
        "updated_at": datetime.utcnow()
    }

    await db.live_ppt_presentations.update_one(
        {"session_id": session_id},
        {"$set": ppt_doc, "$setOnInsert": {"created_at": datetime.utcnow()}},
        upsert=True
    )

    return {
        "success": True,
        "message": "Final PowerPoint presentation successfully generated and saved.",
        "presentation_id": presentation_id,
        "status": "Final PPT Generated",
        "slide_count": ppt_doc["slide_count"],
        "download_url": f"/api/live-review/{session_id}/notes/download"
    }


@router.get("/{session_id}/notes/download")
async def download_live_ppt(
    session_id: str,
    current_user: dict = Depends(get_current_user)
):
    """
    Downloads the generated .pptx presentation file.
    STRICT SECURITY CHECK: Only authorized mentors can download.
    """
    db = get_database()
    session = await db.live_review_sessions.find_one({"session_id": session_id})
    if not session:
        raise HTTPException(status_code=404, detail="Review session not found.")
    await _assert_mentor_access(current_user, session, db)

    ppt = await db.live_ppt_presentations.find_one({"session_id": session_id})
    if not ppt or not ppt.get("pptx_file_path") or not os.path.exists(ppt["pptx_file_path"]):
        raise HTTPException(status_code=404, detail="PowerPoint presentation file has not been generated yet.")

    return FileResponse(
        path=ppt["pptx_file_path"],
        filename=f"Live_Defense_Notes_{session_id}.pptx",
        media_type="application/vnd.openxmlformats-officedocument.presentationml.presentation"
    )


@router.post("/{session_id}/notes/regenerate")
async def regenerate_live_ppt(
    session_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Allows mentor to regenerate the presentation from accumulated transcripts."""
    return await finalize_live_ppt(session_id, current_user)

