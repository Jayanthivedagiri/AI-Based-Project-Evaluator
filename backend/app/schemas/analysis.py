from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime

class ProjectAnalysisResponse(BaseModel):
    id: str
    project_id: str
    # 20 required extraction fields
    project_title: str
    domain: str
    problem_statement: str
    objective: str
    existing_system: str
    proposed_system: str
    technologies: List[str] = []
    programming_languages: List[str] = []
    frameworks: List[str] = []
    architecture: str
    modules: List[str] = []
    algorithms: List[str] = []
    dataset: str
    dataset_size: str
    methodology: str
    implementation: str
    results: str
    evaluation_metrics: List[str] = []
    limitations: List[str] = []
    future_scope: List[str] = []
    summary: str
    analysis_status: str = "Completed"
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

class MissingAreaItem(BaseModel):
    id: str
    project_id: str
    category: str # Dataset, Algorithm, Methodology, Results, Architecture, Implementation, Limitations
    item: str
    description: str
    severity: str # High, Medium, Low
    source: str # Project Report, Presentation, Audio Transcript
    status: str = "Open" # Open, Verified, Resolved

class QuestionItem(BaseModel):
    id: str
    project_id: str
    question: str
    category: str # Basic, Technical, Application, Analytical, Critical, Methodology, Database, Problem-Solving, Implementation, Weakness
    difficulty: str # Basic, Intermediate, Advanced
    priority: str # High, Medium, Low
    reason: str
    related_component: str
    source: Optional[str] = "Project Materials"
    asked: bool = False
    satisfaction: Optional[str] = None # Satisfactory, Requires Clarification, Unsatisfactory
    evaluator_note: Optional[str] = None
    student_answer: Optional[str] = None
    submission_status: Optional[str] = None # 'draft', 'submitted'
    answered_at: Optional[datetime] = None
    answered_by: Optional[str] = None
    created_at: Optional[datetime] = None

class ConsistencyItem(BaseModel):
    id: str
    project_id: str
    source_a: str
    source_b: str
    issue_type: str
    description: str
    evidence: str
    severity: str # High, Medium, Low
    verification_question: str
    status: str = "Requires Verification" # Requires Verification, Resolved, Dismissed

class TranscriptResponse(BaseModel):
    id: str
    project_id: str
    file_id: Optional[str] = None
    file_url: Optional[str] = None
    transcript_text: str
    language: str = "English"
    review_mode: Optional[str] = "ASYNCHRONOUS"
    confidence: Optional[float] = 0.95
    duration: Optional[int] = 0
    timestamps: Optional[List[Dict[str, Any]]] = []
    relevance: Optional[Dict[str, Any]] = None
    created_at: Optional[datetime] = None

class TranscriptUpdateRequest(BaseModel):
    transcript_text: str
    language: Optional[str] = None


class TermExplainRequest(BaseModel):
    term: str
    context: Optional[str] = ""

class TermExplainResponse(BaseModel):
    term: str
    explanation: str
    category: str
    evaluator_tip: Optional[str] = None
