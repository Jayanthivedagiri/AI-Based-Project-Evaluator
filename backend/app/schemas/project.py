from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime

class StudentInfo(BaseModel):
    name: str = Field(..., min_length=2)
    register_number: str = Field(..., min_length=1)
    department: str
    year: str = "IV"
    section: str = "A"
    email: Optional[str] = None
    contact_number: Optional[str] = None
    institution: Optional[str] = None

class ProjectCreate(BaseModel):
    title: str = Field(..., min_length=3)
    domain: str
    project_type: str = "Individual" # Individual, Team
    mentor_name: Optional[str] = "Not Assigned"
    mentor_id: Optional[str] = None
    session_id: Optional[str] = None
    student: StudentInfo
    review_mode: Optional[str] = "ASYNCHRONOUS" # ASYNCHRONOUS, LIVE
    # Detailed Project Fields
    objective: Optional[str] = ""
    problem_statement: Optional[str] = ""
    existing_system: Optional[str] = ""
    proposed_system: Optional[str] = ""
    modules: Optional[List[str]] = []
    methodology: Optional[str] = ""
    expected_outcome: Optional[str] = ""
    # Technical Fields
    technologies: Optional[List[str]] = []
    programming_languages: Optional[List[str]] = []
    frameworks: Optional[List[str]] = []
    database_used: Optional[str] = ""
    apis_used: Optional[List[str]] = []
    libraries_used: Optional[List[str]] = []
    algorithms_used: Optional[List[str]] = []
    tools_used: Optional[List[str]] = []
    deployment_tech: Optional[str] = ""
    other_details: Optional[str] = ""

class ProjectUpdate(BaseModel):
    title: Optional[str] = None
    domain: Optional[str] = None
    project_type: Optional[str] = None
    mentor_name: Optional[str] = None
    mentor_id: Optional[str] = None
    session_id: Optional[str] = None
    review_mode: Optional[str] = None
    status: Optional[str] = None # Uploaded, Processing, Analyzing, Completed, Reviewed
    student: Optional[StudentInfo] = None
    objective: Optional[str] = None
    problem_statement: Optional[str] = None
    existing_system: Optional[str] = None
    proposed_system: Optional[str] = None
    modules: Optional[List[str]] = None
    methodology: Optional[str] = None
    expected_outcome: Optional[str] = None
    technologies: Optional[List[str]] = None
    programming_languages: Optional[List[str]] = None
    frameworks: Optional[List[str]] = None
    database_used: Optional[str] = None
    apis_used: Optional[List[str]] = None
    libraries_used: Optional[List[str]] = None
    algorithms_used: Optional[List[str]] = None
    tools_used: Optional[List[str]] = None
    deployment_tech: Optional[str] = None
    other_details: Optional[str] = None

class ProjectFileResponse(BaseModel):
    id: str
    file_type: str # pdf, ppt, audio
    original_filename: str
    file_size: int
    processing_status: str
    created_at: Optional[datetime] = None

class ProjectResponse(BaseModel):
    id: str
    title: str
    domain: str
    project_type: str
    mentor_name: Optional[str] = None
    mentor_id: Optional[str] = None
    session_id: Optional[str] = None
    review_mode: Optional[str] = "ASYNCHRONOUS"
    status: str
    review_status: str = "Not Reviewed" # Not Reviewed, In Progress, Reviewed
    student: StudentInfo
    user_id: Optional[str] = None
    evaluator_id: Optional[str] = None
    objective: Optional[str] = ""
    problem_statement: Optional[str] = ""
    existing_system: Optional[str] = ""
    proposed_system: Optional[str] = ""
    modules: Optional[List[str]] = []
    methodology: Optional[str] = ""
    expected_outcome: Optional[str] = ""
    technologies: Optional[List[str]] = []
    programming_languages: Optional[List[str]] = []
    frameworks: Optional[List[str]] = []
    database_used: Optional[str] = ""
    apis_used: Optional[List[str]] = []
    libraries_used: Optional[List[str]] = []
    algorithms_used: Optional[List[str]] = []
    tools_used: Optional[List[str]] = []
    deployment_tech: Optional[str] = ""
    other_details: Optional[str] = ""
    files: List[ProjectFileResponse] = []
    has_analysis: bool = False
    missing_count: int = 0
    questions_count: int = 0
    inconsistencies_count: int = 0
    answers_count: int = 0
    answer_submission_status: Optional[str] = "draft" # draft, submitted
    answers_submitted_at: Optional[datetime] = None
    answers_submitted_by: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

