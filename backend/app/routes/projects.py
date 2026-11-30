from fastapi import APIRouter, Depends, HTTPException, status, Query
from app.database import get_database
from app.schemas.project import ProjectCreate, ProjectUpdate, ProjectResponse
from app.auth.dependencies import get_current_user, verify_project_access
from datetime import datetime
from bson import ObjectId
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
        "mentor_id": proj.get("mentor_id") or proj.get("evaluator_id"),
        "session_id": proj.get("session_id"),
        "review_mode": proj.get("review_mode", "ASYNCHRONOUS"),
        "status": proj.get("status", "Uploaded"),
        "review_status": proj.get("review_status", "Not Reviewed"),
        "student": proj.get("student", {}),
        "user_id": proj.get("user_id"),
        "evaluator_id": proj.get("evaluator_id") or proj.get("mentor_id"),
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
    query = {}

    # If student, show only student's project by their active authenticated user ID
    if current_user.get("role") == "student":
        user_id = str(current_user["_id"])
        query["user_id"] = user_id
    elif current_user.get("role") in ["evaluator", "mentor", "project_mentor"] and current_user.get("role") != "admin":
        # If mentor/evaluator, show projects assigned to them or unassigned
        uid = str(current_user["_id"])
        uname = current_user.get("name", "")
        query["$or"] = [
            {"mentor_id": uid},
            {"evaluator_id": uid},
            {"mentor_name": uname},
            {"mentor_id": None},
            {"evaluator_id": None}
        ]

    if mentor_id:
        query["mentor_id"] = mentor_id
    if domain and domain != "All":
        query["domain"] = domain
    if status and status != "All":
        query["status"] = status
    if review_status and review_status != "All":
        query["review_status"] = review_status
    if session_id and session_id != "All":
        query["session_id"] = session_id

    if search:
        search_regex = {"$regex": search, "$options": "i"}
        search_condition = [
            {"title": search_regex},
            {"student.name": search_regex},
            {"student.register_number": search_regex},
            {"domain": search_regex}
        ]
        if "$or" in query:
            query = {"$and": [{"$or": query["$or"]}, {"$or": search_condition}]}
        else:
            query["$or"] = search_condition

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

@router.delete("/{id}")
async def delete_project(id: str, current_user: dict = Depends(get_current_user)):
    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=True)
    oid = proj["_id"]

    await db.projects.delete_one({"_id": oid})
    await db.project_files.delete_many({"project_id": id})
    await db.project_analysis.delete_one({"project_id": id})
    await db.missing_areas.delete_many({"project_id": id})
    await db.questions.delete_many({"project_id": id})
    await db.consistency_checks.delete_many({"project_id": id})
    await db.transcripts.delete_many({"project_id": id})
    await db.reviews.delete_one({"project_id": id})

    return {"message": "Project and associated records deleted successfully"}

