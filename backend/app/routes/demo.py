from fastapi import APIRouter, Depends, HTTPException
from app.database import get_database
from app.utils.demo_data import seed_initial_demo_data

router = APIRouter(prefix="/api/demo", tags=["Demo"])

@router.post("/seed")
async def reset_demo_data():
    db = get_database()
    # Reset projects, files, analysis, questions, missing areas, reviews, consistency
    await db.projects.delete_many({})
    await db.project_files.delete_many({})
    await db.project_analysis.delete_many({})
    await db.missing_areas.delete_many({})
    await db.questions.delete_many({})
    await db.consistency_checks.delete_many({})
    await db.transcripts.delete_many({})
    await db.reviews.delete_many({})

    await seed_initial_demo_data(db)
    
    flagship = await db.projects.find_one({"title": "AI-Based Plant Disease Detection"})
    flagship_id = str(flagship["_id"]) if flagship else ""
    return {
        "success": True,
        "message": "Demo data initialized with 5 realistic student projects",
        "flagship_project_id": flagship_id
    }

@router.get("/flagship")
async def get_flagship_project():
    db = get_database()
    flagship = await db.projects.find_one({"title": "AI-Based Plant Disease Detection"})
    if not flagship:
        await seed_initial_demo_data(db)
        flagship = await db.projects.find_one({"title": "AI-Based Plant Disease Detection"})

    return {
        "id": str(flagship["_id"]) if flagship else None,
        "title": flagship.get("title") if flagship else None
    }
