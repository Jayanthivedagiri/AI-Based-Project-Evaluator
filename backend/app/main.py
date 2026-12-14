from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
import os
import logging
from contextlib import asynccontextmanager

from app.config import settings
from app.database import connect_to_mongo, close_mongo_connection, get_database
from app.utils.demo_data import seed_initial_demo_data

# Import routers
from app.routes.auth import router as auth_router
from app.routes.projects import router as projects_router
from app.routes.upload import router as upload_router
from app.routes.analysis import router as analysis_router, term_router
from app.routes.questions import router as questions_router
from app.routes.reviews import router as reviews_router
from app.routes.sessions import router as sessions_router
from app.routes.admin import router as admin_router
from app.routes.demo import router as demo_router
from app.routes.extensions import router as extensions_router
from app.routes.live_review import router as live_review_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("uvicorn.error")

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("Initializing AI-Based Student Project Evaluator Assistance System...")
    await connect_to_mongo()
    db = get_database()
    try:
        await seed_initial_demo_data(db)
        logger.info("Demo data checked/seeded successfully.")
    except Exception as e:
        logger.error(f"Demo data seed error: {e}")
    yield
    # Shutdown
    await close_mongo_connection()

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Academic platform for AI-powered student project understanding, missing information detection, and grounded evaluator assistance.",
    version="1.0.0",
    lifespan=lifespan
)

BLOCKED_PUBLIC_AUDIO_EXTS = {".mp3", ".wav", ".m4a", ".ogg", ".aac", ".webm"}


@app.middleware("http")
async def block_public_audio_uploads(request: Request, call_next):
    if request.method in ("GET", "HEAD"):
        path_lower = request.url.path.lower()
        if path_lower.startswith("/uploads/") and os.path.splitext(path_lower)[1] in BLOCKED_PUBLIC_AUDIO_EXTS:
            return JSONResponse(
                status_code=403,
                content={"detail": "Direct unauthenticated access to audio files is disabled."},
            )
    return await call_next(request)


# CORS Middleware configuration (registered after http middleware so CORS headers apply to 403 responses too)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In development allow all origins including localhost:5173
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Static file serving for uploaded files
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

# Include Routers
app.include_router(auth_router)
app.include_router(projects_router)
app.include_router(upload_router)
app.include_router(analysis_router)
app.include_router(term_router)
app.include_router(questions_router)
app.include_router(reviews_router)
app.include_router(sessions_router)
app.include_router(admin_router)
app.include_router(demo_router)
app.include_router(extensions_router)
app.include_router(live_review_router)

@app.get("/api/health", tags=["System"])
async def health_check():
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "environment": settings.ENVIRONMENT,
        "mongo_connected": get_database() is not None
    }

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    import traceback
    traceback.print_exc()
    logger.error(f"Global unhandled error at {request.url.path}: {exc}\n{traceback.format_exc()}")
    return JSONResponse(
        status_code=500,
        content={"detail": f"Internal server error: {str(exc)}"}
    )
