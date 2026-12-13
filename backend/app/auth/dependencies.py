from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from app.auth.jwt import decode_access_token
from app.database import get_database
from bson import ObjectId
import logging

logger = logging.getLogger("uvicorn.error")

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)

def normalize_role(role: str) -> str:
    """Normalize various mentor/evaluator role representations."""
    r = str(role or "").strip().lower()
    if r in ["mentor", "evaluator", "project_mentor", "faculty", "staff"]:
        return "evaluator"
    return r

def is_mentor_or_evaluator(role: str) -> bool:
    """Return True if role belongs to mentor/evaluator/admin."""
    return normalize_role(role) in ["evaluator", "admin"]

async def get_current_user(token: str = Depends(oauth2_scheme)):
    if not token:
        logger.warning("[AUTH] get_current_user called with NO token")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"},
        )
    payload = decode_access_token(token)
    if payload is None:
        logger.warning("[AUTH] Token decoding failed or expired")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    user_id: str = payload.get("sub")
    if user_id is None:
        logger.warning("[AUTH] User ID ('sub') not present in token payload")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User ID not present in token",
        )
    
    db = get_database()
    try:
        user = await db.users.find_one({"_id": ObjectId(user_id)})
    except Exception:
        user = await db.users.find_one({"id": user_id})
        
    if user is None:
        logger.warning(f"[AUTH] User {user_id} not found in MongoDB users collection")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
        )
    user["id"] = str(user["_id"])
    jwt_email = payload.get("email")
    jwt_role = payload.get("role")
    db_email = user.get("email")
    db_role = user.get("role")

    token_prefix = token[:10] + "..." if len(token) > 10 else "short_token"
    logger.info(
        f"[AUTH TRACE] User authenticated: id={user['id']}, db_email={db_email}, "
        f"jwt_email={jwt_email}, db_role={db_role}, jwt_role={jwt_role}, token_sig={token_prefix}"
    )
    return user

def require_role(allowed_roles: list[str]):
    async def role_checker(current_user: dict = Depends(get_current_user)):
        user_role = normalize_role(current_user.get("role", "evaluator"))
        normalized_allowed = [normalize_role(r) for r in allowed_roles]
        if user_role not in normalized_allowed and "admin" not in allowed_roles and user_role != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied for role '{current_user.get('role')}'. Required: {allowed_roles}",
            )
        return current_user
    return role_checker


async def require_admin(current_user: dict = Depends(get_current_user)) -> dict:
    """Dedicated dependency ensuring only administrators can perform the action."""
    user_role = normalize_role(current_user.get("role", ""))
    if user_role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: Only administrators can permanently delete projects.",
        )
    return current_user


async def verify_project_access(
    project_id: str,
    current_user: dict,
    write_access: bool = False
) -> dict:
    """
    Verify project access.

    Students: Access only their own projects.
    Mentors: Access only projects assigned to them.
    Admins: Can access all existing projects.

    The write_access parameter is retained for compatibility
    with existing API routes. Individual routes enforce
    their action-specific permissions.
    """

    db = get_database()

    try:
        oid = ObjectId(project_id)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid project ID format"
        )

    proj = await db.projects.find_one({"_id": oid})

    if not proj:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found"
        )

    user_role = normalize_role(current_user.get("role"))
    user_id = str(
        current_user.get("_id")
        or current_user.get("id")
        or ""
    ).strip()

    # Administrators can access all existing projects.
    if user_role == "admin":
        return proj

    # Students can access only their own projects.
    if user_role == "student":
        project_owner_id = str(
            proj.get("user_id") or ""
        ).strip()

        if not user_id or project_owner_id != user_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied: You are not authorized to access another student's project or records."
            )

        return proj

    # Mentors/evaluators can access only their assigned projects.
    if user_role == "evaluator":
        assigned_mentor_id = str(
            proj.get("assigned_mentor_id")
            or proj.get("mentor_id")
            or proj.get("evaluator_id")
            or ""
        ).strip()

        if not user_id or user_id != assigned_mentor_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied: You are not the assigned mentor for this project."
            )

        return proj

    # Unknown roles are not permitted.
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Access denied: Your role is not authorized to access this project."
    )