import os
import shutil
from typing import Optional, List, Dict
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from app.database import get_database
from app.config import settings
from app.auth.dependencies import get_current_user, verify_project_access
from app.processing.pdf_extractor import extract_text_from_pdf
from app.processing.ppt_extractor import extract_text_from_ppt
from app.processing.audio_processor import process_audio_file
from datetime import datetime
from bson import ObjectId

router = APIRouter(prefix="/api/projects/{id}", tags=["File Uploads"])

ALLOWED_PDF = [".pdf"]
ALLOWED_PPT = [".ppt", ".pptx"]
ALLOWED_AUDIO = [".mp3", ".wav", ".m4a", ".ogg", ".aac", ".webm"]

async def save_and_record_file(project_id: str, file: UploadFile, file_type: str, allowed_exts: list):
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in allowed_exts:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid file format for {file_type.upper()}. Allowed formats: {', '.join(allowed_exts)}"
        )

    project_dir = os.path.join(settings.UPLOAD_DIR, project_id)
    os.makedirs(project_dir, exist_ok=True)
    
    clean_filename = f"{file_type}_{int(datetime.utcnow().timestamp())}_{file.filename}"
    saved_path = os.path.join(project_dir, clean_filename)

    with open(saved_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    file_size = os.path.getsize(saved_path)
    return clean_filename, saved_path, file_size

@router.post("/upload/pdf")
async def upload_pdf(id: str, file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=True)

    filename, saved_path, file_size = await save_and_record_file(id, file, "pdf", ALLOWED_PDF)

    # Perform PDF extraction
    extraction = extract_text_from_pdf(saved_path)
    extracted_text = extraction.get("full_text", "")

    file_doc = {
        "_id": ObjectId(),
        "project_id": id,
        "student_id": proj.get("user_id") or str(current_user["_id"]),
        "file_type": "pdf",
        "original_filename": file.filename,
        "file_path": saved_path,
        "file_size": file_size,
        "mime_type": file.content_type or "application/pdf",
        "processing_status": "Processed" if extraction.get("success") else "Failed",
        "extracted_text": extracted_text,
        "metadata": {
            "total_pages": extraction.get("total_pages", 0),
            "headings": extraction.get("detected_headings", [])
        },
        "created_at": datetime.utcnow()
    }
    await db.project_files.insert_one(file_doc)
    await db.projects.update_one({"_id": ObjectId(id)}, {"$set": {"status": "Uploaded", "updated_at": datetime.utcnow()}})

    return {
        "id": str(file_doc["_id"]),
        "original_filename": file.filename,
        "file_size": file_size,
        "extracted_characters": len(extracted_text),
        "pages": extraction.get("total_pages", 0),
        "status": file_doc["processing_status"]
    }

@router.post("/upload/ppt")
async def upload_ppt(id: str, file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=True)

    filename, saved_path, file_size = await save_and_record_file(id, file, "ppt", ALLOWED_PPT)

    # Perform PPT extraction
    extraction = extract_text_from_ppt(saved_path)
    extracted_text = extraction.get("full_text", "")

    file_doc = {
        "_id": ObjectId(),
        "project_id": id,
        "student_id": proj.get("user_id") or str(current_user["_id"]),
        "file_type": "ppt",
        "original_filename": file.filename,
        "file_path": saved_path,
        "file_size": file_size,
        "mime_type": file.content_type or "application/vnd.ms-powerpoint",
        "processing_status": "Processed" if extraction.get("success") else "Failed",
        "extracted_text": extracted_text,
        "metadata": {
            "total_slides": extraction.get("total_slides", 0),
            "titles": extraction.get("slide_titles", [])
        },
        "created_at": datetime.utcnow()
    }
    await db.project_files.insert_one(file_doc)
    await db.projects.update_one({"_id": ObjectId(id)}, {"$set": {"status": "Uploaded", "updated_at": datetime.utcnow()}})


    return {
        "id": str(file_doc["_id"]),
        "original_filename": file.filename,
        "file_size": file_size,
        "extracted_characters": len(extracted_text),
        "slides": extraction.get("total_slides", 0),
        "status": file_doc["processing_status"]
    }

@router.post("/upload/audio")
async def upload_audio(
    id: str,
    file: UploadFile = File(...),
    language: str = Form("Auto Detect"),
    duration: Optional[int] = Form(0),
    review_mode: Optional[str] = Form("ASYNCHRONOUS"),
    current_user: dict = Depends(get_current_user)
):
    # Only mentors/evaluators and admins can record and submit audio
    if current_user.get("role") == "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Students are not authorized to upload or record audio. Live audio recording is conducted exclusively by the Mentor."
        )

    db = get_database()
    proj = await db.projects.find_one({"_id": ObjectId(id)})
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found")

    filename, saved_path, file_size = await save_and_record_file(id, file, "audio", ALLOWED_AUDIO)

    # 50 MB file size limit validation (50 * 1024 * 1024 bytes)
    if file_size > 50 * 1024 * 1024:
        if os.path.exists(saved_path):
            os.remove(saved_path)
        raise HTTPException(
            status_code=400,
            detail="Audio file must be 50 MB or smaller."
        )

    # Perform Multilingual Audio processing
    proc = process_audio_file(
        saved_path,
        project_title=proj.get("title", ""),
        domain=proj.get("domain", ""),
        requested_language=language
    )
    transcript_text = proc.get("transcript", "")

    # Clean URL for client streaming
    rel_path = f"/uploads/{id}/{filename}"

    file_doc = {
        "_id": ObjectId(),
        "project_id": id,
        "file_type": "audio",
        "original_filename": file.filename,
        "file_path": saved_path,
        "file_url": rel_path,
        "file_size": file_size,
        "duration": duration,
        "review_mode": review_mode,
        "mime_type": file.content_type or "audio/webm",
        "processing_status": "Processed" if proc.get("success") else "Failed",
        "extracted_text": transcript_text,
        "created_at": datetime.utcnow()
    }
    await db.project_files.insert_one(file_doc)

    # Also record in recordings collection for explicit tracking
    recording_doc = {
        "_id": ObjectId(),
        "project_id": id,
        "student_id": proj.get("user_id"),
        "mentor_id": proj.get("mentor_id") or proj.get("evaluator_id"),
        "review_mode": review_mode,
        "file_url": rel_path,
        "duration": duration,
        "language": proc.get("language", "English"),
        "processing_status": "Processed" if proc.get("success") else "Failed",
        "created_at": datetime.utcnow()
    }
    await db.recordings.insert_one(recording_doc)

    # Fetch existing PDF text if available to aid relevance context
    pdf_text = ""
    pdf_files = db.project_files.find({"project_id": id, "file_type": "pdf"})
    async for pf in pdf_files:
        pdf_text += "\n" + pf.get("extracted_text", "")

    # Store transcript with audio reference and duration
    from app.services.gemini_service import validate_project_relevance
    relevance_result = validate_project_relevance(transcript_text, proj, pdf_text=pdf_text.strip())

    transcript_doc = {
        "_id": ObjectId(),
        "project_id": id,
        "file_id": str(file_doc["_id"]),
        "recording_id": str(recording_doc["_id"]),
        "file_url": rel_path,
        "transcript_text": transcript_text,
        "language": proc.get("language", "English"),
        "confidence": proc.get("confidence", 0.95),
        "duration": duration,
        "review_mode": review_mode,
        "timestamps": proc.get("timestamps", []),
        "relevance": relevance_result,
        "created_at": datetime.utcnow()
    }
    await db.transcripts.insert_one(transcript_doc)

    # Update recording doc with relevance status
    await db.recordings.update_one(
        {"_id": recording_doc["_id"]},
        {"$set": {"relevance": relevance_result}}
    )

    # DECISION RULE:
    # 1. Relevant (is_relevant: true): Automatically trigger AI Project Analysis + Generate questions.
    # 2. Uncertain / Unclear (is_relevant: None): Send for Evaluator Review, trigger analysis so evaluator can assess.
    # 3. Unrelated (is_relevant: false): Genuine mismatch. Do not synthesize into project questions.
    analysis_triggered = False
    if relevance_result.get("is_relevant") in (True, None):
        try:
            from app.ai.analyzer import analyze_project_content
            analyzed = analyze_project_content(
                project_id=id,
                title=proj.get("title", ""),
                domain=proj.get("domain", ""),
                pdf_text=pdf_text.strip(),
                audio_transcript=transcript_text.strip(),
                project_details=proj
            )
            analysis_data = analyzed["analysis"]
            analysis_data["project_id"] = id
            analysis_data["updated_at"] = datetime.utcnow()

            existing_analysis = await db.project_analysis.find_one({"project_id": id})
            if existing_analysis:
                await db.project_analysis.update_one({"project_id": id}, {"$set": analysis_data})
            else:
                analysis_data["_id"] = ObjectId()
                analysis_data["created_at"] = datetime.utcnow()
                await db.project_analysis.insert_one(analysis_data)

            # Insert missing areas
            await db.missing_areas.delete_many({"project_id": id})
            if analyzed.get("missing_areas"):
                for m in analyzed["missing_areas"]:
                    m["_id"] = ObjectId()
                await db.missing_areas.insert_many(analyzed["missing_areas"])

            # Insert generated questions
            await db.questions.delete_many({"project_id": id, "asked": False})
            if analyzed.get("questions"):
                for q in analyzed["questions"]:
                    q["_id"] = ObjectId()
                    q["project_id"] = id
                    q["created_at"] = datetime.utcnow()
                await db.questions.insert_many(analyzed["questions"])

            analysis_triggered = True
        except Exception as e:
            # Non-blocking if analysis service encounters transient error
            pass

    await db.projects.update_one(
        {"_id": ObjectId(id)},
        {"$set": {
            "status": "Completed" if analysis_triggered else "Uploaded",
            "review_mode": review_mode,
            "last_audio_relevance": relevance_result,
            "updated_at": datetime.utcnow()
        }}
    )

    return {
        "success": True,
        "id": str(file_doc["_id"]),
        "recording_id": str(recording_doc["_id"]),
        "original_filename": file.filename,
        "filename": file.filename,
        "file_url": rel_path,
        "file_size": file_size,
        "duration": duration,
        "language": proc.get("language", "English"),
        "transcript_preview": transcript_text[:120] + "...",
        "project_id": id,
        "status": file_doc["processing_status"],
        "relevance": relevance_result,
        "analysis_triggered": analysis_triggered
    }

@router.get("/recordings")
async def get_project_recordings(id: str, current_user: dict = Depends(get_current_user)):
    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=False)
    cursor = db.recordings.find({"project_id": id}).sort("created_at", -1)
    recordings = []
    is_student = current_user.get("role") == "student"

    async for r in cursor:
        # Also grab original_filename from project_files if available
        file_doc = await db.project_files.find_one({"project_id": id, "file_url": r.get("file_url")})
        filename = r.get("filename") or (file_doc.get("original_filename") if file_doc else os.path.basename(r.get("file_url", "")))
        file_size = r.get("file_size") or (file_doc.get("file_size") if file_doc else 0)

        # Grab transcript text and relevance if available
        t_doc = await db.transcripts.find_one({"recording_id": str(r["_id"])})
        if not t_doc and file_doc:
            t_doc = await db.transcripts.find_one({"file_id": str(file_doc["_id"])})

        relevance = r.get("relevance") or (t_doc.get("relevance") if t_doc else None)

        recordings.append({
            "id": str(r["_id"]),
            "project_id": r.get("project_id", id),
            "student_id": r.get("student_id") or proj.get("user_id"),
            "mentor_id": r.get("mentor_id") or proj.get("mentor_id") or proj.get("evaluator_id"),
            "filename": filename,
            "original_filename": filename,
            # Audio Privacy: Students must not access or download raw mentor audio recordings
            "file_url": None if is_student else r.get("file_url"),
            "file_size": file_size,
            "duration": r.get("duration", 0),
            "language": r.get("language", "English"),
            "review_mode": r.get("review_mode", "ASYNCHRONOUS"),
            "status": r.get("processing_status", "Uploaded"),
            "processing_status": r.get("processing_status", "Uploaded"),
            "transcript_text": t_doc.get("transcript_text", "") if t_doc else "",
            "relevance": relevance,
            "created_at": r.get("created_at")
        })
    return recordings

@router.get("/files")
async def get_project_files(id: str, current_user: dict = Depends(get_current_user)):
    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=False)
    cursor = db.project_files.find({"project_id": id}).sort("created_at", -1)
    files = []
    is_student = current_user.get("role") == "student"

    async for f in cursor:
        ftype = f.get("file_type")
        files.append({
            "id": str(f["_id"]),
            "file_type": ftype,
            "original_filename": f.get("original_filename"),
            # Audio Privacy: Strip audio URLs from student access
            "file_url": None if (is_student and ftype == "audio") else f.get("file_url"),
            "file_size": f.get("file_size"),
            "processing_status": f.get("processing_status"),
            "extracted_characters": len(f.get("extracted_text", "")),
            "created_at": f.get("created_at")
        })
    return files

@router.delete("/files/{file_id}")
async def delete_project_file(id: str, file_id: str, current_user: dict = Depends(get_current_user)):
    db = get_database()
    proj = await verify_project_access(id, current_user, write_access=True)
    file_doc = await db.project_files.find_one({"_id": ObjectId(file_id), "project_id": id})
    if not file_doc:
        raise HTTPException(status_code=404, detail="File not found")


    # Remove on disk
    if os.path.exists(file_doc.get("file_path", "")):
        try:
            os.remove(file_doc.get("file_path"))
        except Exception:
            pass

    await db.project_files.delete_one({"_id": ObjectId(file_id)})
    if file_doc.get("file_type") == "audio":
        await db.transcripts.delete_many({"file_id": file_id})
        await db.recordings.delete_many({"project_id": id, "file_url": file_doc.get("file_url")})

    # Check remaining files and transcripts
    remaining_files = await db.project_files.find({"project_id": id}).to_list(100)
    remaining_transcripts = await db.transcripts.find({"project_id": id}).to_list(100)

    has_remaining_pdf = any(
        f.get("file_type") == "pdf" or f.get("original_filename", "").lower().endswith(".pdf")
        for f in remaining_files
    )
    has_remaining_ppt = any(
        f.get("file_type") == "ppt" or f.get("original_filename", "").lower().endswith((".ppt", ".pptx"))
        for f in remaining_files
    )
    has_remaining_voice = len(remaining_transcripts) > 0 or any(
        f.get("file_type") == "audio" for f in remaining_files
    )

    unasked_filter = {
        "project_id": id,
        "asked": False,
        "$or": [{"student_answer": None}, {"student_answer": ""}]
    }

    # If the deleted file was PDF and no PDFs remain, remove unasked PDF questions and invalidate combined questions
    if file_doc.get("file_type") == "pdf" and not has_remaining_pdf:
        pdf_q_filter = dict(unasked_filter)
        pdf_q_filter["source"] = {"$regex": r"pdf", "$options": "i"}
        await db.questions.delete_many(pdf_q_filter)
        # Combined questions require PDF + Voice; if PDF is gone, invalidate unasked combined questions
        combined_q_filter = dict(unasked_filter)
        combined_q_filter["source"] = {"$regex": r"combined|missing", "$options": "i"}
        await db.questions.delete_many(combined_q_filter)

    # If the deleted file was audio and no audio remains, remove unasked Voice questions and invalidate combined questions
    if file_doc.get("file_type") == "audio" and not has_remaining_voice:
        voice_q_filter = dict(unasked_filter)
        voice_q_filter["source"] = {"$regex": r"voice|transcript|oral", "$options": "i"}
        await db.questions.delete_many(voice_q_filter)
        # Combined questions require PDF + Voice; if Voice is gone, invalidate unasked combined questions
        combined_q_filter = dict(unasked_filter)
        combined_q_filter["source"] = {"$regex": r"combined|missing", "$options": "i"}
        await db.questions.delete_many(combined_q_filter)

    # If NO source materials remain at all, clear all unasked questions and invalidate project analysis
    if not has_remaining_pdf and not has_remaining_ppt and not has_remaining_voice:
        await db.questions.delete_many(unasked_filter)
        await db.missing_areas.delete_many({"project_id": id})
        await db.consistency_checks.delete_many({"project_id": id})
        await db.project_analysis.delete_many({"project_id": id})
        await db.projects.update_one(
            {"_id": ObjectId(id)},
            {"$set": {"status": "Pending", "updated_at": datetime.utcnow()}}
        )

    return {"message": "File deleted successfully"}

