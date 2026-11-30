from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime

# ==========================================
# MENTOR-INITIATED LIVE REVIEW SCHEMAS
# ==========================================

class CreateLiveReviewSessionRequest(BaseModel):
    project_id: str
    student_id: Optional[str] = None
    custom_note: Optional[str] = ""

class InvitationResponseRequest(BaseModel):
    response: Optional[str] = None
    status: Optional[str] = None # Support both 'status' and 'response'
    rejection_reason: Optional[str] = None

class LiveTranscriptChunkRequest(BaseModel):
    speaker_role: str # "student" or "mentor"
    transcript_text: str
    timestamp_seconds: float
    is_answer_to_question_id: Optional[str] = None

class QuestionSelectRequest(BaseModel):
    question_id: str

class LiveSessionFrameSnapshotRequest(BaseModel):
    frame_base64: str
    timestamp_seconds: Optional[float] = 0.0
    context_note: Optional[str] = ""

class QuestionUpdateRequest(BaseModel):
    question_text: Optional[str] = None
    category: Optional[str] = None
    expected_answer_points: Optional[List[str]] = None

class FollowUpQuestionRequest(BaseModel):
    question_id: str
    student_answer_text: Optional[str] = ""
    classification: Optional[str] = "Partially Correct"

class LiveAnswerEvaluateRequest(BaseModel):
    question_id: str
    spoken_answer_text: str
    timestamp_seconds: Optional[float] = 0.0

class LiveAnswerOverrideRequest(BaseModel):
    classification: str # "Correct", "Partially Correct", "Incorrect"
    mentor_feedback: Optional[str] = ""
    override_reason: Optional[str] = ""

class EndLiveSessionRequest(BaseModel):
    duration_seconds: float

class UpdateReviewSummaryRequest(BaseModel):
    summary_markdown: str
    topics_discussed: Optional[List[str]] = []
    strengths: Optional[List[str]] = []
    weaknesses: Optional[List[str]] = []
    mentor_feedback: Optional[str] = ""
    final_status: Optional[str] = "Approved" # "Approved", "Needs Revision"
