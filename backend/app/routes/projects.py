from fastapi import APIRouter, Depends, HTTPException, status, Query
from app.database import get_database
from app.schemas.project import ProjectCreate, ProjectUpdate, ProjectResponse
from app.auth.dependencies import (
    get_current_user,
    verify_project_access,
    normalize_role,
    require_admin
)
from datetime import datetime
from bson import ObjectId
import os
import shutil
import logging
from app.config import settings

logger = logging.getLogger("uvicorn.error")
from typing import List, Optional

router = APIRouter(prefix="/api/projects", tags=["Projects"])

async def format_project_response(db, proj: dict) -> dict:
    pid = str(proj["_id"])
    files_cursor = db.project_files.find({"project_id": pid})
    files = []
    async for f in files_cursor:
        files.append({
            "id": str(f["_id"]),
            "file_type": f.get("file_type", ""),
            "original_filename": f.get("original_filename", ""),
            "file_size": f.get("file_size", 0),
            "processing_status": f.get("processing_status", "Pending"),
            "created_at": f.get("created_at")
        })

    analysis_doc = await db.project_analysis.find_one({"project_id": pid})
    missing_count = await db.missing_areas.count_documents({"project_id": pid})
    questions_count = await db.questions.count_documents({"project_id": pid})
    inconsistencies_count = await db.consistency_checks.count_documents({"project_id": pid})
    answers_count = await db.questions.count_documents({
        "project_id": pid,
        "student_answer": {"$exists": True, "$ne": ""}
    })

    return {
        "id": pid,
        "title": proj.get("title", ""),
        "domain": proj.get("domain", ""),
        "project_type": proj.get("project_type", "Individual"),
        "mentor_name": proj.get("mentor_name"),
        "mentor_id": (
    proj.get("assigned_mentor_id")
    or proj.get("mentor_id")
    or proj.get("evaluator_id")
),
        "session_id": proj.get("session_id"),
        "review_mode": proj.get("review_mode", "ASYNCHRONOUS"),
        "status": proj.get("status", "Uploaded"),
        "review_status": proj.get("review_status", "Not Reviewed"),
        "student": proj.get("student", {}),
        "user_id": proj.get("user_id"),
        "evaluator_id": (
    proj.get("assigned_mentor_id")
    or proj.get("evaluator_id")
    or proj.get("mentor_id")
),
        "objective": proj.get("objective", ""),
        "problem_statement": proj.get("problem_statement", ""),
        "existing_system": proj.get("existing_system", ""),
        "proposed_system": proj.get("proposed_system", ""),
        "modules": proj.get("modules", []),
        "methodology": proj.get("methodology", ""),
        "expected_outcome": proj.get("expected_outcome", ""),
        "technologies": proj.get("technologies", []),
        "programming_languages": proj.get("programming_languages", []),
        "frameworks": proj.get("frameworks", []),
        "database_used": proj.get("database_used", ""),
        "apis_used": proj.get("apis_used", []),
        "libraries_used": proj.get("libraries_used", []),
        "algorithms_used": proj.get("algorithms_used", []),
        "tools_used": proj.get("tools_used", []),
        "deployment_tech": proj.get("deployment_tech", ""),
        "other_details": proj.get("other_details", ""),
        "files": files,
        "has_analysis": analysis_doc is not None,
        "missing_count": missing_count,
        "questions_count": questions_count,
        "inconsistencies_count": inconsistencies_count,
        "answers_count": answers_count,
        "answer_submission_status": proj.get("answer_submission_status", "draft"),
        "answers_submitted_at": proj.get("answers_submitted_at"),
        "answers_submitted_by": proj.get("answers_submitted_by"),
        "created_at": proj.get("created_at"),
        "updated_at": proj.get("updated_at")
    }

@router.post("", response_model=ProjectResponse)
async def create_project(payload: ProjectCreate, current_user: dict = Depends(get_current_user)):
    db = get_database()
    pid = ObjectId()
    student_dict = payload.student.dict()
    # If the creator is a student, attach their email/id
    if current_user.get("role") == "student":
        student_dict["email"] = current_user.get("email")

    mentor_id = payload.mentor_id
    mentor_name = payload.mentor_name

    # Mentor Assignment:
    # Do NOT automatically assign an arbitrary or previous mentor.
    # Mentor is assigned only if explicitly chosen or through explicit admin assignment.
    if mentor_id and str(mentor_id).strip():
        m_user = await db.users.find_one({"_id": ObjectId(str(mentor_id).strip())})
        if m_user:
            mentor_id = str(m_user["_id"])
            mentor_name = m_user.get("name")
        else:
            mentor_id = None
            mentor_name = "Not Assigned"
    elif mentor_name and mentor_name.strip() and mentor_name.strip().lower() not in ["not assigned", "mentor not assigned", "none", "pending"]:
        m_user = await db.users.find_one({
            "name": {"$regex": f"^{mentor_name.strip()}$", "$options": "i"},
            "role": {"$in": ["evaluator", "mentor", "project_mentor", "admin"]}
        })
        if m_user:
            mentor_id = str(m_user["_id"])
            mentor_name = m_user.get("name")
        else:
            mentor_id = None
            mentor_name = "Not Assigned"
    else:
        mentor_id = None
        mentor_name = "Not Assigned"

    project_doc = {
        "_id": pid,
        "title": payload.title,
        "domain": payload.domain,
        "project_type": payload.project_type,
        "mentor_name": mentor_name or "Not Assigned",
        "mentor_id": mentor_id,
        "session_id": payload.session_id,
        "review_mode": payload.review_mode or "ASYNCHRONOUS",
        "status": "Uploaded",
        "review_status": "Not Reviewed",
        "student": student_dict,
        "user_id": str(current_user["_id"]),
        "evaluator_id": mentor_id or (str(current_user["_id"]) if current_user.get("role") != "student" else None),
        "objective": payload.objective or "",
        "problem_statement": payload.problem_statement or "",
        "existing_system": payload.existing_system or "",
        "proposed_system": payload.proposed_system or "",
        "modules": payload.modules or [],
        "methodology": payload.methodology or "",
        "expected_outcome": payload.expected_outcome or "",
        "technologies": payload.technologies or [],
        "programming_languages": payload.programming_languages or [],
        "frameworks": payload.frameworks or [],
        "database_used": payload.database_used or "",
        "apis_used": payload.apis_used or [],
        "libraries_used": payload.libraries_used or [],
        "algorithms_used": payload.algorithms_used or [],
        "tools_used": payload.tools_used or [],
        "deployment_tech": payload.deployment_tech or "",
        "other_details": payload.other_details or "",
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }
    await db.projects.insert_one(project_doc)
    return await format_project_response(db, project_doc)


@router.get("", response_model=List[ProjectResponse])
async def list_projects(
    search: Optional[str] = None,
    domain: Optional[str] = None,
    status: Optional[str] = None,
    review_status: Optional[str] = None,
    session_id: Optional[str] = None,
    mentor_id: Optional[str] = None,
    current_user: dict = Depends(get_current_user)
):
    db = get_database()
    query_conditions = []

    user_role = normalize_role(current_user.get("role"))
    user_id = str(
        current_user.get("_id")
        or current_user.get("id")
        or ""
    ).strip()

    # Students: show only their own projects.
    if user_role == "student":
        if not user_id:
            raise HTTPException(
                status_code=401,
                detail="Authenticated student ID is missing."
            )

        query_conditions.append({"user_id": user_id})

    # Mentors: show only projects assigned to their account.
    elif user_role == "evaluator":
        if not user_id:
            raise HTTPException(
                status_code=401,
                detail="Authenticated mentor ID is missing."
            )

        query_conditions.append({
            "$expr": {
                "$eq": [
                    {
                        "$toString": {
                            "$cond": [
                                {
                                    "$ne": [
                                        {"$ifNull": ["$assigned_mentor_id", ""]},
                                        ""
                                    ]
                                },
                                "$assigned_mentor_id",
                                {
                                    "$cond": [
                                        {
                                            "$ne": [
                                                {"$ifNull": ["$mentor_id", ""]},
                                                ""
                                            ]
                                        },
                                        "$mentor_id",
                                        "$evaluator_id"
                                    ]
                                }
                            ]
                        }
                    },
                    user_id
                ]
            }
        })

    # Administrators can view all projects.
    elif user_role != "admin":
        raise HTTPException(
            status_code=403,
            detail="Access denied: Unauthorized user role."
        )

    # Optional filters.
    if mentor_id:
        query_conditions.append({"mentor_id": mentor_id})

    if domain and domain != "All":
        query_conditions.append({"domain": domain})

    if status and status != "All":
        query_conditions.append({"status": status})

    if review_status and review_status != "All":
        query_conditions.append({"review_status": review_status})

    if session_id and session_id != "All":
        query_conditions.append({"session_id": session_id})

    if search:
        search_regex = {"$regex": search, "$options": "i"}

        query_conditions.append({
            "$or": [
                {"title": search_regex},
                {"student.name": search_regex},
                {"student.register_number": search_regex},
                {"domain": search_regex}
            ]
        })

    query = (
        {"$and": query_conditions}
        if query_conditions
        else {}
    )

    cursor = db.projects.find(query).sort("created_at", -1)

    results = []
    async for proj in cursor:
        results.append(await format_project_response(db, proj))

    return results

@router.get("/{id}", response_model=ProjectResponse)
async def get_project(id: str, current_user: dict = Depends(get_current_user)):
    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=False)
    return await format_project_response(db, proj)

@router.put("/{id}", response_model=ProjectResponse)
async def update_project(id: str, payload: ProjectUpdate, current_user: dict = Depends(get_current_user)):
    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=True)
    oid = proj["_id"]

    update_fields = {"updated_at": datetime.utcnow()}
    data = payload.dict(exclude_unset=True)
    for k, v in data.items():
        if v is not None:
            update_fields[k] = v

    await db.projects.update_one({"_id": oid}, {"$set": update_fields})
    updated_proj = await db.projects.find_one({"_id": oid})
    return await format_project_response(db, updated_proj)

def _has_symlink_component(path: str) -> bool:
    """
    Checks that a path is absolute, has no '..' traversal segments, and has no
    symlinks or Windows directory junctions in any component up to the root.
    Fails closed (returns True) if any component cannot be safely inspected.
    """
    try:
        if not path or not isinstance(path, str) or not os.path.isabs(path):
            return True
        parts = [p for p in path.replace("\\", "/").split("/") if p]
        if ".." in parts:
            return True

        has_isjunction = hasattr(os.path, "isjunction")
        current = os.path.abspath(path)
        while True:
            if os.path.islink(current):
                return True
            if has_isjunction and os.path.isjunction(current):
                return True
            parent = os.path.dirname(current)
            if parent == current:
                break
            current = parent
        return False
    except Exception:
        return True


def _is_within_root(root: str, target: str) -> bool:
    """Safely checks whether target is inside root, handling ValueError across drives."""
    try:
        return os.path.commonpath([root, target]) == root and os.path.normcase(target) != os.path.normcase(root)
    except ValueError:
        return False


@router.delete("/{id}")
async def delete_project(id: str, current_user: dict = Depends(require_admin)):
    db = get_database()
    try:
        oid = ObjectId(id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid project ID format")

    project_id = str(oid)
    proj = await db.projects.find_one({"_id": oid})
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")

    # 1. Collect session IDs and generated PPTX file paths owned by this project's sessions
    session_docs = await db.live_review_sessions.find(
        {"project_id": project_id}, {"session_id": 1}
    ).to_list(length=None)
    session_ids = [s["session_id"] for s in session_docs if s.get("session_id")]
    allowed_pptx_names = {f"live_defense_{sid}.pptx" for sid in session_ids}

    ppt_docs = []
    if session_ids:
        ppt_docs = await db.live_ppt_presentations.find(
            {"project_id": project_id, "session_id": {"$in": session_ids}},
            {"session_id": 1, "pptx_file_path": 1}
        ).to_list(length=None)
    pptx_paths = [p["pptx_file_path"] for p in ppt_docs if p.get("pptx_file_path")]

    # 2. Check every path component for symlinks BEFORE resolving with realpath()
    raw_upload_root = os.path.abspath(settings.UPLOAD_DIR)
    raw_live_ppt_root = os.path.abspath(os.path.join(raw_upload_root, "live_ppt"))
    raw_project_dir = os.path.abspath(os.path.join(raw_upload_root, project_id))

    if _has_symlink_component(raw_upload_root) or _has_symlink_component(raw_live_ppt_root):
        logger.error("Blocked symlink in upload root or live_ppt directory.")
        raise HTTPException(
            status_code=500,
            detail="Unsafe symlink path detected in storage root. Deletion aborted."
        )

    if _has_symlink_component(raw_project_dir):
        logger.error(f"Blocked symlink in project upload dir: {raw_project_dir}")
        raise HTTPException(
            status_code=500,
            detail="Unsafe symlink upload directory detected during project cleanup. Deletion aborted."
        )

    upload_root = os.path.realpath(raw_upload_root)
    live_ppt_root = os.path.realpath(raw_live_ppt_root)
    if os.path.normcase(live_ppt_root) != os.path.normcase(os.path.join(upload_root, "live_ppt")):
        logger.error(f"Resolved live_ppt_root mismatch: {live_ppt_root}")
        raise HTTPException(
            status_code=500,
            detail="Unsafe live_ppt storage directory detected. Deletion aborted."
        )

    validated_pptx_paths = []
    for raw_path in pptx_paths:
        if _has_symlink_component(raw_path):
            logger.error(f"Blocked symlink/unsafe PPTX deletion path: {raw_path}")
            raise HTTPException(
                status_code=500,
                detail="Unsafe symlink or traversal path detected during project cleanup. Deletion aborted."
            )
        real_ppt = os.path.realpath(raw_path)
        if not _is_within_root(upload_root, real_ppt):
            logger.error(f"Blocked out-of-bounds PPTX deletion path: {real_ppt}")
            raise HTTPException(
                status_code=500,
                detail="Unsafe file path detected during project cleanup. Deletion aborted."
            )
        if (
            os.path.normcase(os.path.dirname(real_ppt)) != os.path.normcase(live_ppt_root)
            or os.path.basename(real_ppt) not in allowed_pptx_names
        ):
            logger.error(f"Blocked PPTX not owned by project '{project_id}' sessions: {real_ppt}")
            raise HTTPException(
                status_code=500,
                detail="PPTX ownership verification failed during project cleanup. Deletion aborted."
            )
        validated_pptx_paths.append(real_ppt)

    project_upload_dir = os.path.realpath(raw_project_dir)
    if (
        not _is_within_root(upload_root, project_upload_dir)
        or os.path.normcase(project_upload_dir) != os.path.normcase(os.path.join(upload_root, project_id))
    ):
        logger.error(f"Blocked unsafe project upload dir deletion: {project_upload_dir}")
        raise HTTPException(
            status_code=500,
            detail="Unsafe upload directory path detected during project cleanup. Deletion aborted."
        )

    # 3. Remove physical files/directories; abort BEFORE MongoDB cleanup on any failure
    try:
        for abs_ppt in validated_pptx_paths:
            if os.path.isfile(abs_ppt):
                os.remove(abs_ppt)
        if os.path.isdir(project_upload_dir):
            shutil.rmtree(project_upload_dir)
    except Exception as exc:
        logger.error(f"Filesystem cleanup failed for project '{id}': {exc}")
        raise HTTPException(
            status_code=500,
            detail="Failed to remove project files. Project deletion aborted; please retry."
        )

    # 4. Delete session-scoped child records (only after physical cleanup succeeds)
    if session_ids:
        session_only_filter = {"session_id": {"$in": session_ids}}
        await db.live_transcripts.delete_many(session_only_filter)
        await db.live_student_answers.delete_many(session_only_filter)

        project_session_filter = {"project_id": project_id, "session_id": {"$in": session_ids}}
        await db.live_generated_questions.delete_many(project_session_filter)
        await db.live_review_summaries.delete_many(project_session_filter)
        await db.live_ppt_presentations.delete_many(project_session_filter)

    # 5. Delete project-scoped child records
    project_filter = {"project_id": project_id}
    await db.live_ppt_presentations.delete_many(project_filter)
    await db.live_review_sessions.delete_many(project_filter)
    await db.live_sessions.delete_many(project_filter)
    await db.student_answers.delete_many(project_filter)
    await db.cross_source_comparisons.delete_many(project_filter)
    await db.presentation_notes.delete_many(project_filter)
    await db.journal_recommendations.delete_many(project_filter)
    await db.journal_shortlists.delete_many(project_filter)
    await db.project_files.delete_many(project_filter)
    await db.project_analysis.delete_many(project_filter)
    await db.missing_areas.delete_many(project_filter)
    await db.questions.delete_many(project_filter)
    await db.consistency_checks.delete_many(project_filter)
    await db.transcripts.delete_many(project_filter)
    await db.recordings.delete_many(project_filter)
    await db.reviews.delete_many(project_filter)

    # 5. Delete main project document LAST
    await db.projects.delete_one({"_id": oid})

    return {
        "message": "Project and associated records deleted successfully"
    }

