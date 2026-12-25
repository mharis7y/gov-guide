from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Dict, List

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = BACKEND_DIR.parent

# Canonical department slugs (Spec) <-> Frontend ServiceCategory aliases
DEPARTMENT_ALIASES: Dict[str, str] = {
    "nadra": "nadra",
    "cnic": "nadra",
    "dgip_passport": "dgip_passport",
    "passport": "dgip_passport",
    "vehicle_traffic": "vehicle_traffic",
    "vehicle": "vehicle_traffic",
    "domicile": "domicile",
}

DEPARTMENT_TO_FRONTEND: Dict[str, str] = {
    "nadra": "cnic",
    "dgip_passport": "passport",
    "vehicle_traffic": "vehicle",
    "domicile": "domicile",
}

DEPARTMENT_META: Dict[str, Dict[str, str]] = {
    "nadra": {
        "display_name": "CNIC & NICOP Services (NADRA)",
        "jurisdiction": "Federal (Pakistan)",
        "official_portal_url": "https://www.nadra.gov.pk/identityDocument/cnic",
    },
    "dgip_passport": {
        "display_name": "Passport Services (DGIP)",
        "jurisdiction": "Federal (Pakistan)",
        "official_portal_url": "https://dgip.gov.pk/eServices/online-passport.php",
    },
    "vehicle_traffic": {
        "display_name": "Vehicle Registration & Tax (KP Excise)",
        "jurisdiction": "Khyber Pakhtunkhwa",
        "official_portal_url": "https://www.kpexcise.gov.pk/new/mvtax/",
    },
    "domicile": {
        "display_name": "Domicile Certificate (KP CFC & E-Domicile)",
        "jurisdiction": "Khyber Pakhtunkhwa",
        "official_portal_url": "https://pmru.kp.gov.pk/e-domicile.php",
    },
}


def normalize_department(value: str | None) -> str | None:
    """Normalize either canonical department slug or frontend service_category alias."""
    if not value:
        return None
    cleaned = value.strip().lower()
    return DEPARTMENT_ALIASES.get(cleaned)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    allowed_origins: str = "http://localhost:3000,http://localhost:5173,https://gov-guide.onrender.com"

    # Supabase
    supabase_url: str = ""
    supabase_publishable_key: str = ""
    supabase_service_role_key: str = ""
    supabase_jwt_secret: str = ""

    # LLM Providers
    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-120b"
    groq_timeout_seconds: float = 12.0

    gemini_api_key: str = ""
    gemini_model: str = "gemini-4-hydrogen"
    gemini_use_interactions: bool = True
    # Team default. gemini-embedding-2 also works (code handles both). Re-seed after changing:
    # vectors from different models cannot be compared.
    gemini_embedding_model: str = "gemini-embedding-001"
    gemini_timeout_seconds: float = 15.0

    openrouter_api_key: str = ""
    openrouter_model: str = "openrouter/free"
    openrouter_embedding_model: str = "openai/text-embedding-3-small"
    # Vectors from different models cannot be compared. Keep False unless every chunk and query
    # uses the same fallback model.
    openrouter_embedding_fallback: bool = False
    openrouter_timeout_seconds: float = 15.0

    # Admin Fixed Credentials (No OAuth / No Public Sign-Up)
    admin_username: str = "admin"
    admin_password: str = "admin"
    admin_jwt_secret: str = ""

    # Render Deploy Hook (Optional)
    render_deploy_hook_url: str = ""

    # Rate Limiting & Cache
    rate_limit_query: str = "15/minute"
    rate_limit_report: str = "5/minute"
    cache_ttl_hours: int = 24

    @property
    def effective_admin_jwt_secret(self) -> str:
        return self.admin_jwt_secret or self.supabase_jwt_secret or "govguide-local-admin-secret-key-32b"

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
