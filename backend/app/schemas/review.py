from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime

class ReviewSaveRequest(BaseModel):
    status: str = "In Progress" # Not Reviewed, In Progress, Reviewed
    general_notes: Optional[str] = ""
    technical_observations: Optional[str] = ""
    questions_asked: Optional[List[str]] = []
    follow_up: Optional[str] = ""
    final_feedback: Optional[str] = ""
    overall_sentiment: Optional[str] = "Neutral" # Positive, Needs Work, Promising, Incomplete

class ReviewResponse(BaseModel):
    id: str
    project_id: str
    evaluator_id: str
    status: str = "Not Reviewed"
    general_notes: str = ""
    technical_observations: str = ""
    questions_asked: List[str] = []
    follow_up: str = ""
    final_feedback: str = ""
    overall_sentiment: str = "Neutral"
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

class SessionCreate(BaseModel):
    name: str = Field(..., min_length=2)
    department: str
    date: str
    description: Optional[str] = ""

class SessionResponse(BaseModel):
    id: str
    name: str
    department: str
    date: str
    description: Optional[str] = ""
    total_projects: int = 0
    reviewed_projects: int = 0
    status: str = "Active" # Active, Completed, Archived
    created_at: Optional[datetime] = None
