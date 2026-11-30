from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime

# ==========================================
# MODULE 1: LIVE REVIEW SCHEMAS
# ==========================================
class LiveSessionStartRequest(BaseModel):
    review_mode: Optional[str] = "LIVE_VIDEO" # LIVE_VIDEO, LIVE_AUDIO, SCREEN_SHARE
    speaking_language: Optional[str] = "Auto Detect"

class LiveSessionFrameRequest(BaseModel):
    timestamp_seconds: float
    frame_base64: str
    context_note: Optional[str] = ""

class LiveSessionCompleteRequest(BaseModel):
    duration_seconds: float
    screen_share_used: Optional[bool] = False
    audio_transcript: Optional[str] = ""

class QuestionApprovalRequest(BaseModel):
    status: str # "approved", "rejected", "edited"
    question_text: Optional[str] = None
    priority: Optional[str] = None

# ==========================================
# MODULE 2: STUDENT ANSWER EVALUATION SCHEMAS
# ==========================================
class AnswerSubmitRequest(BaseModel):
    question_id: str
    answer_text: str
    submission_mode: Optional[str] = "text" # "text" or "voice"
    audio_file_url: Optional[str] = None

class MentorAnswerEvaluationOverride(BaseModel):
    classification: str # "Correct", "Partially Correct", "Incorrect"
    mentor_feedback: Optional[str] = ""
    override_reason: Optional[str] = ""

# ==========================================
# MODULE 4: NOTES & DIAGRAMS SCHEMAS
# ==========================================
class PresentationNotesUpdateRequest(BaseModel):
    notes: List[Dict[str, Any]]
    executive_summary: Optional[str] = None
    diagrams: Optional[List[Dict[str, Any]]] = None

# ==========================================
# MODULE 5: JOURNAL RECOMMENDATION SCHEMAS
# ==========================================
class JournalRecommendationRequest(BaseModel):
    paper_title: str
    abstract: str
    keywords: List[str] = []
    research_domain: str
    publication_type: Optional[str] = "Journal" # "Journal" or "Conference"

class JournalShortlistToggleRequest(BaseModel):
    journal_name: str
    publisher: Optional[str] = None
    issn: Optional[str] = None
    official_website: Optional[str] = None
    submission_link: Optional[str] = None
    submission_status: Optional[str] = None
    relevance_score: Optional[int] = None
    notes: Optional[str] = ""
