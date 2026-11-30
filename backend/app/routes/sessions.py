from fastapi import APIRouter, Depends, HTTPException, status
from app.database import get_database
from app.auth.dependencies import get_current_user
from app.schemas.review import SessionCreate, SessionResponse
from datetime import datetime
from bson import ObjectId
from typing import List

router = APIRouter(prefix="/api/sessions", tags=["Review Sessions"])

@router.get("", response_model=List[SessionResponse])
async def list_sessions(current_user: dict = Depends(get_current_user)):
    db = get_database()
    cursor = db.review_sessions.find().sort("created_at", -1)
    results = []
    async for s in cursor:
        sid = str(s["_id"])
        total = await db.projects.count_documents({"session_id": sid})
        reviewed = await db.projects.count_documents({"session_id": sid, "review_status": "Reviewed"})
        results.append({
            "id": sid,
            "name": s.get("name", ""),
            "department": s.get("department", ""),
            "date": s.get("date", ""),
            "description": s.get("description", ""),
            "total_projects": total,
            "reviewed_projects": reviewed,
            "status": s.get("status", "Active"),
            "created_at": s.get("created_at")
        })
    return results

@router.post("", response_model=SessionResponse)
async def create_session(payload: SessionCreate, current_user: dict = Depends(get_current_user)):
    db = get_database()
    doc = {
        "_id": ObjectId(),
        "name": payload.name,
        "department": payload.department,
        "date": payload.date,
        "description": payload.description,
        "status": "Active",
        "created_at": datetime.utcnow()
    }
    await db.review_sessions.insert_one(doc)
    return {
        "id": str(doc["_id"]),
        "name": doc["name"],
        "department": doc["department"],
        "date": doc["date"],
        "description": doc["description"],
        "total_projects": 0,
        "reviewed_projects": 0,
        "status": doc["status"],
        "created_at": doc["created_at"]
    }
