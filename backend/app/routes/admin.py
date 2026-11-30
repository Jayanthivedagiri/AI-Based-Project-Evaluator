from fastapi import APIRouter, Depends, HTTPException, status
from app.database import get_database
from app.auth.dependencies import get_current_user, require_role
from datetime import datetime
from bson import ObjectId

router = APIRouter(prefix="/api/admin", tags=["Admin"])

@router.get("/stats")
async def get_admin_stats(current_user: dict = Depends(get_current_user)):
    db = get_database()
    total_evaluators = await db.users.count_documents({"role": "evaluator"})
    total_students = await db.users.count_documents({"role": "student"})
    total_projects = await db.projects.count_documents({})
    reviewed_projects = await db.projects.count_documents({"review_status": "Reviewed"})
    in_progress = await db.projects.count_documents({"review_status": "In Progress"})
    pending_reviews = await db.projects.count_documents({"review_status": "Not Reviewed"})
    total_analyses = await db.project_analysis.count_documents({})
    total_questions = await db.questions.count_documents({})
    total_missing = await db.missing_areas.count_documents({})
    total_inconsistencies = await db.consistency_checks.count_documents({})

    # Aggregate domains
    pipeline = [
        {"$group": {"_id": "$domain", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}}
    ]
    domain_counts = []
    async for doc in db.projects.aggregate(pipeline):
        domain_counts.append({"domain": doc["_id"] or "Other", "count": doc["count"]})

    return {
        "total_evaluators": max(total_evaluators, 1),
        "total_students": total_students,
        "total_projects": total_projects,
        "reviewed_projects": reviewed_projects,
        "in_progress": in_progress,
        "pending_reviews": pending_reviews,
        "total_analyses": total_analyses,
        "total_questions": total_questions,
        "total_missing": total_missing,
        "total_inconsistencies": total_inconsistencies,
        "domain_distribution": domain_counts
    }

@router.get("/evaluators")
@router.get("/mentors")
async def list_evaluators(current_user: dict = Depends(get_current_user)):
    db = get_database()
    cursor = db.users.find({"role": {"$in": ["evaluator", "mentor", "project_mentor"]}})
    evaluators = []

    async for u in cursor:
        uid = str(u["_id"])
        assigned_count = await db.projects.count_documents({
            "$or": [{"evaluator_id": uid}, {"mentor_id": uid}, {"mentor_name": u.get("name")}]
        })
        reviewed_count = await db.projects.count_documents({
            "$or": [{"evaluator_id": uid}, {"mentor_id": uid}],
            "review_status": "Reviewed"
        })
        evaluators.append({
            "id": uid,
            "name": u.get("name"),
            "email": u.get("email"),
            "role": u.get("role", "evaluator"),
            "department": u.get("department", "CSE"),
            "assigned_projects": assigned_count,
            "completed_reviews": reviewed_count
        })
    return evaluators
