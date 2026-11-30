from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from datetime import datetime

class UserRegister(BaseModel):
    name: str = Field(..., min_length=2)
    email: EmailStr
    password: str = Field(..., min_length=6)
    role: str = Field(default="evaluator") # evaluator, mentor, admin, student
    department: Optional[str] = "Computer Science and Engineering"
    register_number: Optional[str] = None
    staff_id: Optional[str] = None
    year: Optional[str] = "IV"
    section: Optional[str] = "A"
    phone: Optional[str] = None
    mobile_number: Optional[str] = None
    institution: Optional[str] = None
    college_name: Optional[str] = None

    # Optional initial project submission fields for student registration
    project_title: Optional[str] = None
    project_domain: Optional[str] = None
    project_objective: Optional[str] = None
    technologies: Optional[str] = None
    programming_languages: Optional[str] = None
    frameworks: Optional[str] = None
    database: Optional[str] = None
    methodology: Optional[str] = None
    assigned_mentor_id: Optional[str] = None
    assigned_mentor_name: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserProfileUpdate(BaseModel):
    name: Optional[str] = None
    register_number: Optional[str] = None
    staff_id: Optional[str] = None
    department: Optional[str] = None
    year: Optional[str] = None
    phone: Optional[str] = None
    mobile_number: Optional[str] = None
    institution: Optional[str] = None
    college_name: Optional[str] = None

class UserResponse(BaseModel):
    id: str
    name: str
    email: EmailStr
    role: str
    department: Optional[str] = None
    register_number: Optional[str] = None
    staff_id: Optional[str] = None
    year: Optional[str] = None
    phone: Optional[str] = None
    mobile_number: Optional[str] = None
    institution: Optional[str] = None
    college_name: Optional[str] = None
    created_at: Optional[datetime] = None

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class ForgotPasswordRequest(BaseModel):
    email: EmailStr

class ForgotPasswordResponse(BaseModel):
    message: str
    email_sent: bool = False
    email_configured: bool = True



class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=6)
    confirm_password: str = Field(..., min_length=6)

