import os
from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    PROJECT_NAME: str = "AI-Based Student Project Understanding & Evaluator Assistance System"
    PORT: int = 8000
    HOST: str = "0.0.0.0"
    MONGO_URI: str = "mongodb://localhost:27017"
    MONGO_DB_NAME: str = "evaluator_assistant"
    JWT_SECRET: str = "super_secret_evaluator_jwt_key_2026_academic_platform_token"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    UPLOAD_DIR: str = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "uploads"))
    PRIVATE_UPLOAD_DIR: str = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "private_uploads"))
    GEMINI_API_KEY: Optional[str] = None
    OPENAI_API_KEY: Optional[str] = None
    OLLAMA_HOST: str = "http://localhost:11434"
    OLLAMA_MODEL: str = "qwen2.5:7b"
    ENVIRONMENT: str = "development"
    FRONTEND_URL: str = "http://localhost:5173"
    RESET_TOKEN_EXPIRE_MINUTES: int = 15

    # SMTP Configuration
    SMTP_HOST: Optional[str] = None
    SMTP_PORT: int = 587
    SMTP_USERNAME: Optional[str] = None
    SMTP_PASSWORD: Optional[str] = None
    SMTP_FROM_EMAIL: Optional[str] = None
    SMTP_TLS: bool = True

    @property
    def is_smtp_configured(self) -> bool:
        return bool(
            self.SMTP_HOST
            and str(self.SMTP_HOST).strip()
            and self.SMTP_FROM_EMAIL
            and str(self.SMTP_FROM_EMAIL).strip()
            and self.SMTP_USERNAME
            and str(self.SMTP_USERNAME).strip()
            and self.SMTP_PASSWORD
            and str(self.SMTP_PASSWORD).strip()
        )



    class Config:
        env_file = os.path.join(os.path.dirname(__file__), "..", ".env")
        extra = "ignore"

settings = Settings()
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
os.makedirs(settings.PRIVATE_UPLOAD_DIR, exist_ok=True)
