from fastapi import APIRouter, Depends, HTTPException, status
from app.database import get_database
from app.schemas.user import (
    UserRegister, UserLogin, UserResponse, UserProfileUpdate, TokenResponse,
    ForgotPasswordRequest, ForgotPasswordResponse, ResetPasswordRequest
)
from app.auth.security import get_password_hash, verify_password
from app.auth.jwt import create_access_token
from app.auth.dependencies import get_current_user
from app.config import settings
from app.utils.email import send_password_reset_email
from datetime import datetime, timezone, timedelta
from bson import ObjectId
import secrets
import hashlib
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

def format_user_response(user_doc: dict) -> dict:
    phone_val = user_doc.get("mobile_number") or user_doc.get("phone")
    college_val = user_doc.get("college_name") or user_doc.get("institution")
    return {
        "id": str(user_doc["_id"]),
        "name": user_doc.get("name", ""),
        "email": user_doc.get("email", ""),
        "role": user_doc.get("role", "evaluator"),
        "department": user_doc.get("department"),
        "register_number": user_doc.get("register_number"),
        "staff_id": user_doc.get("staff_id"),
        "year": user_doc.get("year"),
        "phone": phone_val,
        "mobile_number": phone_val,
        "institution": college_val,
        "college_name": college_val,
        "created_at": user_doc.get("created_at")
    }

@router.post("/register", response_model=TokenResponse)
async def register(payload: UserRegister):
    db = get_database()
    clean_email = payload.email.lower().strip()
    existing = await db.users.find_one({"email": clean_email})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email already exists"
        )

    # If student registration number provided, ensure it is unique among students
    clean_reg_no = payload.register_number.strip() if payload.register_number else None
    if clean_reg_no:
        existing_reg = await db.users.find_one({"register_number": clean_reg_no})
        if existing_reg:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"An account with registration number '{clean_reg_no}' already exists"
            )
    
    requested_role = (payload.role or "").strip().lower()

    if requested_role == "student":
        role = "student"
    elif requested_role in ["mentor", "evaluator", "project_mentor"]:
        role = "evaluator"
    elif requested_role == "admin":
        role = "admin"
    else:
        role = "evaluator"

    mobile = payload.mobile_number or payload.phone
    college = payload.college_name or payload.institution

    # If student registration, enforce student role and key profile fields
    if payload.register_number:
        role = "student"

    user_id = ObjectId()
    user_doc = {
        "_id": user_id,
        "name": payload.name,
        "email": payload.email.lower(),
        "password_hash": get_password_hash(payload.password),
        "role": role,
        "department": payload.department or "Computer Science and Engineering",
        "register_number": payload.register_number,
        "staff_id": payload.staff_id,
        "year": payload.year or "IV",
        "section": payload.section or "A",
        "phone": mobile,
        "mobile_number": mobile,
        "institution": college,
        "college_name": college,
        "created_at": datetime.utcnow()
    }
    await db.users.insert_one(user_doc)

    # If student provided project information & mentor assignment at registration, create project immediately
    if role == "student" and (payload.project_title or payload.assigned_mentor_id):
        # Validate mentor exists
        mentor_name = payload.assigned_mentor_name
        mentor_id = payload.assigned_mentor_id
        if mentor_id:
            mentor_doc = await db.users.find_one({
                "_id": ObjectId(mentor_id) if ObjectId.is_valid(mentor_id) else mentor_id
            })
            if mentor_doc:
                mentor_name = mentor_doc.get("name", mentor_name)

        project_doc = {
            "_id": ObjectId(),
            "user_id": str(user_id),
            "title": payload.project_title or "Final Year Capstone Project",
            "domain": payload.project_domain or "Computer Science and Engineering",
            "project_type": "Individual",
            "mentor_id": mentor_id,
            "mentor_name": mentor_name or "Mentor Not Assigned",
            "objective": payload.project_objective or "",
            "problem_statement": "",
            "existing_system": "",
            "proposed_system": "",
            "modules": [],
            "methodology": payload.methodology or "",
            "expected_outcome": "",
            "technologies": [t.strip() for t in payload.technologies.split(",")] if payload.technologies else [],
            "programming_languages": [l.strip() for l in payload.programming_languages.split(",")] if payload.programming_languages else ["Python"],
            "frameworks": [f.strip() for f in payload.frameworks.split(",")] if payload.frameworks else ["FastAPI", "React"],
            "database_used": payload.database or "MongoDB",
            "status": "Submitted",
            "review_status": "Not Reviewed",
            "student": {
                "name": payload.name,
                "register_number": payload.register_number or "",
                "department": payload.department or "Computer Science and Engineering",
                "year": payload.year or "IV",
                "section": payload.section or "A",
                "email": payload.email.lower(),
                "contact_number": mobile,
                "institution": college
            },
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow()
        }
        await db.projects.insert_one(project_doc)
    
    token = create_access_token({
        "sub": str(user_doc["_id"]),
        "email": user_doc["email"],
        "role": user_doc["role"],
        "name": user_doc["name"]
    })
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": format_user_response(user_doc)
    }

@router.post("/login", response_model=TokenResponse)
async def login(payload: UserLogin):
    db = get_database()
    user = await db.users.find_one({"email": payload.email.lower()})
    if not user or not verify_password(payload.password, user.get("password_hash", "")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )
    
    token = create_access_token({
        "sub": str(user["_id"]),
        "email": user.get("email"),
        "role": user.get("role", "evaluator"),
        "name": user.get("name")
    })
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": format_user_response(user)
    }

@router.get("/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return format_user_response(current_user)

@router.put("/profile", response_model=UserResponse)
async def update_profile(payload: UserProfileUpdate, current_user: dict = Depends(get_current_user)):
    db = get_database()
    uid = current_user["_id"]
    update_data = {k: v for k, v in payload.dict().items() if v is not None}
    
    # Synchronize phone <-> mobile_number and institution <-> college_name
    if "mobile_number" in update_data and "phone" not in update_data:
        update_data["phone"] = update_data["mobile_number"]
    elif "phone" in update_data and "mobile_number" not in update_data:
        update_data["mobile_number"] = update_data["phone"]

    if "college_name" in update_data and "institution" not in update_data:
        update_data["institution"] = update_data["college_name"]
    elif "institution" in update_data and "college_name" not in update_data:
        update_data["college_name"] = update_data["institution"]

    if update_data:
        await db.users.update_one({"_id": uid}, {"$set": update_data})
    updated_user = await db.users.find_one({"_id": uid})
    return format_user_response(updated_user)

@router.delete("/account")
async def delete_account(current_user: dict = Depends(get_current_user)):
    """
    Deletes the authenticated student/user account along with all associated
    projects, files, recordings, transcripts, analyses, questions, consistency checks,
    and reviews to ensure a completely clean state upon re-registration.
    """
    db = get_database()
    uid = current_user["_id"]
    uid_str = str(uid)
    user_email = (current_user.get("email") or "").strip().lower()
    user_reg = (current_user.get("register_number") or "").strip()

    # Find all projects owned by or associated with this user
    proj_query = {"$or": [{"user_id": uid_str}]}
    if user_email:
        proj_query["$or"].append({"student.email": user_email})
    if user_reg:
        proj_query["$or"].append({"student.register_number": user_reg})

    projects_cursor = db.projects.find(proj_query)
    project_ids = []
    async for p in projects_cursor:
        project_ids.append(str(p["_id"]))

    if project_ids:
        # Cascade delete all dependent data across collections
        await db.project_files.delete_many({"project_id": {"$in": project_ids}})
        await db.recordings.delete_many({"project_id": {"$in": project_ids}})
        await db.transcripts.delete_many({"project_id": {"$in": project_ids}})
        await db.project_analysis.delete_many({"project_id": {"$in": project_ids}})
        await db.missing_areas.delete_many({"project_id": {"$in": project_ids}})
        await db.questions.delete_many({"project_id": {"$in": project_ids}})
        await db.consistency_checks.delete_many({"project_id": {"$in": project_ids}})
        await db.reviews.delete_many({"project_id": {"$in": project_ids}})

        # Delete the projects themselves
        await db.projects.delete_many({"_id": {"$in": [ObjectId(pid) for pid in project_ids]}})

    # Invalidate any password reset tokens
    await db.password_resets.delete_many({"user_id": uid})

    # Finally, delete the user account
    await db.users.delete_one({"_id": uid})

    return {
        "success": True,
        "message": "Account and all associated project data have been permanently deleted."
    }

@router.post("/forgot-password", response_model=ForgotPasswordResponse)
async def forgot_password(payload: ForgotPasswordRequest):
    """
    Initiates the password reset flow.
    Generates a secure token, hashes it for MongoDB storage, and sends an email via SMTP.
    To prevent account enumeration, returns a neutral confirmation message.
    Validates that the email is successfully handed off to the SMTP server.
    When SMTP is not configured in development mode, alerts that email is not configured.
    Never exposes direct reset tokens in production or when SMTP is configured.
    """
    db = get_database()
    email_clean = payload.email.strip().lower()
    user = await db.users.find_one({"email": email_clean})

    is_dev = settings.ENVIRONMENT.lower() == "development"
    smtp_configured = settings.is_smtp_configured

    neutral_message = "If an account exists for this email, password reset instructions have been sent."

    # If SMTP is not configured:
    if not smtp_configured:
        logger.warning(
            "Password reset requested, but SMTP email delivery is not configured (missing SMTP_HOST or SMTP_FROM_EMAIL in backend/.env)."
        )
        if not is_dev:
            # In production, do not pretend; return safe service unavailable error
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Email delivery service is currently not configured. Please contact the administrator."
            )
        # In development mode, return a clear configuration error to inform developer
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="SMTP email delivery is not configured in backend/.env. Please configure SMTP_HOST, SMTP_PORT, SMTP_USERNAME, SMTP_PASSWORD, and SMTP_FROM_EMAIL to deliver password reset emails."
        )

    # When SMTP is properly configured:
    if not user:
        # Prevent account enumeration: return neutral message
        return ForgotPasswordResponse(
            message=neutral_message,
            email_sent=True,
            email_configured=True
        )

    # Invalidate any existing unused reset tokens for this user
    await db.password_resets.delete_many({"user_id": user["_id"]})

    # Generate cryptographically secure reset token
    raw_token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=settings.RESET_TOKEN_EXPIRE_MINUTES)

    # Store hashed token in database
    await db.password_resets.insert_one({
        "user_id": user["_id"],
        "token_hash": token_hash,
        "expires_at": expires_at,
        "used": False,
        "created_at": datetime.now(timezone.utc)
    })

    reset_url = f"{settings.FRONTEND_URL.rstrip('/')}/reset-password?token={raw_token}"

    # Hand off to SMTP server
    email_delivered = send_password_reset_email(
        to_email=user["email"],
        reset_url=reset_url,
        user_name=user.get("name")
    )

    if not email_delivered:
        # SMTP handoff failed: log diagnostic safely and do NOT claim email was sent
        logger.error(f"Failed to hand off password reset email to SMTP server for user {user['_id']}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to send password reset email via the mail server. Please try again later or check server configuration."
        )

    # Email was successfully accepted by SMTP server:
    return ForgotPasswordResponse(
        message=neutral_message,
        email_sent=True,
        email_configured=True
    )



@router.post("/reset-password")
async def reset_password(payload: ResetPasswordRequest):
    """
    Validates the password reset token, checks expiration and non-reuse,
    and securely updates the user's password with bcrypt hash.
    """
    if payload.new_password != payload.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Passwords do not match."
        )

    if len(payload.new_password) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 6 characters long."
        )

    db = get_database()
    raw_token = payload.token.strip()
    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()

    # Find token record
    reset_record = await db.password_resets.find_one({
        "token_hash": token_hash,
        "used": False
    })

    if not reset_record:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or already used password reset link."
        )

    # Check expiration
    expires_at = reset_record.get("expires_at")
    if expires_at:
        # Normalize timezone if needed
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) > expires_at:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This password reset link has expired. Please request a new one."
            )

    user_id = reset_record["user_id"]
    user = await db.users.find_one({"_id": user_id})
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User associated with this token was not found."
        )

    # Hash new password
    new_hash = get_password_hash(payload.new_password)

    # Update user password
    await db.users.update_one(
        {"_id": user_id},
        {"$set": {"password_hash": new_hash, "updated_at": datetime.now(timezone.utc)}}
    )

    # Mark token as used immediately so it cannot be reused
    await db.password_resets.update_one(
        {"_id": reset_record["_id"]},
        {"$set": {"used": True, "used_at": datetime.now(timezone.utc)}}
    )

    return {
        "success": True,
        "message": "Your password has been reset successfully."
    }

