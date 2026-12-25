import jwt
from fastapi.testclient import TestClient

from app.api import admin as admin_api
from app.core.config import get_settings
from app.main import app


def _make_token(role: str, secret: str) -> str:
    return jwt.encode(
        {
            "sub": "user-123",
            "email": "test@govguide.pk",
            "aud": "authenticated",
            "app_metadata": {"role": role},
        },
        secret,
        algorithm="HS256",
    )


def test_admin_routes_require_admin_role(monkeypatch):
    """Unauthenticated and standard citizen tokens receive HTTP 403 on /api/admin/*."""
    settings = get_settings()
    monkeypatch.setattr(settings, "supabase_jwt_secret", "test-secret-key-at-least-32-bytes!!")
    monkeypatch.setattr(admin_api, "get_supabase_client", lambda: None)

    client = TestClient(app)

    # 1. Unauthenticated -> 403
    res_unauth = client.get("/api/admin/departments/nadra/docs")
    assert res_unauth.status_code == 403

    # 2. Citizen token (role='authenticated') -> 403
    citizen_token = _make_token("authenticated", settings.supabase_jwt_secret)
    res_citizen = client.get(
        "/api/admin/departments/nadra/docs",
        headers={"Authorization": f"Bearer {citizen_token}"},
    )
    assert res_citizen.status_code == 403

    # 3. Admin token (role='admin') -> 200
    admin_token = _make_token("admin", settings.supabase_jwt_secret)
    res_admin = client.get(
        "/api/admin/departments/nadra/docs",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert res_admin.status_code == 200
    assert res_admin.json()["department"] == "nadra"

    # 4. Fixed Admin login endpoint -> wrong password 401, valid credentials 200 + access
    bad_login = client.post(
        "/api/admin/login",
        json={"username": settings.admin_username, "password": "wrong-password"},
    )
    assert bad_login.status_code == 401

    good_login = client.post(
        "/api/admin/login",
        json={"username": settings.admin_username, "password": settings.admin_password},
    )
    assert good_login.status_code == 200
    fixed_token = good_login.json()["access_token"]
    res_fixed = client.get(
        "/api/admin/departments/nadra/docs",
        headers={"Authorization": f"Bearer {fixed_token}"},
    )
    assert res_fixed.status_code == 200
