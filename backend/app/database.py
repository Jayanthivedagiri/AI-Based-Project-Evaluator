from motor.motor_asyncio import AsyncIOMotorClient
import logging
from app.config import settings

logger = logging.getLogger("uvicorn.error")

class Database:
    client: AsyncIOMotorClient = None
    db = None

db = Database()

async def connect_to_mongo():
    try:
        db.client = AsyncIOMotorClient(settings.MONGO_URI, serverSelectionTimeoutMS=5000)
        db.db = db.client[settings.MONGO_DB_NAME]
        # Ping database
        await db.client.admin.command('ping')
        logger.info(f"Connected to MongoDB at {settings.MONGO_URI}, DB: {settings.MONGO_DB_NAME}")

        # Setup Indexes
        await db.db.users.create_index("email", unique=True)
        await db.db.projects.create_index("evaluator_id")
        await db.db.projects.create_index("session_id")
        await db.db.projects.create_index("status")
        await db.db.project_files.create_index("project_id")
        await db.db.transcripts.create_index("project_id")
        await db.db.project_analysis.create_index("project_id", unique=True)
        await db.db.missing_areas.create_index("project_id")
        await db.db.questions.create_index("project_id")
        await db.db.consistency_checks.create_index("project_id")
        await db.db.reviews.create_index("project_id", unique=True)
        await db.db.review_sessions.create_index("name")
        await db.db.password_resets.create_index("token_hash", unique=True)
        await db.db.password_resets.create_index("user_id")

        # 8th Semester Extensions
        await db.db.live_sessions.create_index("project_id")
        await db.db.live_sessions.create_index("status")
        await db.db.student_answers.create_index([("project_id", 1), ("question_id", 1)])
        await db.db.cross_source_comparisons.create_index("project_id")
        await db.db.presentation_notes.create_index("project_id")
        await db.db.journal_recommendations.create_index("project_id")

        # Mentor-Initiated Live Review WebRTC & Real-time Indexes
        await db.db.live_review_sessions.create_index("session_id", unique=True)
        await db.db.live_review_sessions.create_index("mentor_id")
        await db.db.live_review_sessions.create_index("student_id")
        await db.db.live_review_sessions.create_index("project_id")
        await db.db.live_review_sessions.create_index("invitation_status")
        await db.db.live_transcripts.create_index("session_id")
        await db.db.live_generated_questions.create_index("session_id")
        await db.db.live_student_answers.create_index("session_id")
        await db.db.live_review_summaries.create_index("session_id", unique=True)
        await db.db.live_ppt_presentations.create_index("session_id", unique=True)
        await db.db.live_ppt_presentations.create_index("project_id")
        await db.db.live_ppt_presentations.create_index("mentor_id")
        logger.info("MongoDB collections and indexes ensured successfully.")
    except Exception as e:
        logger.error(f"Failed to connect to MongoDB: {e}")
        raise e

async def close_mongo_connection():
    if db.client:
        db.client.close()
        logger.info("MongoDB connection closed.")

def get_database():
    return db.db
