from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from tests.conftest import login, make_user


def test_register_and_verify(client: TestClient):
    res = client.post(
        "/auth/register",
        json={"username": "newuser", "password": "password123", "display_name": "  New User  ", "phone": "+15559999"},
    )
    assert res.status_code == 200
    login = client.post("/auth/login", json={"username": "newuser", "password": "password123"})
    assert login.status_code == 403
    otp = client.post("/auth/verify-otp", json={"username": "newuser", "otp": "123456"})
    assert otp.status_code == 200
    me = client.get("/auth/me", headers={"Authorization": f"Bearer {otp.json()['access_token']}"})
    assert me.status_code == 200
    assert me.json()["username"] == "newuser"
    assert me.json()["display_name"] == "New User"


def test_duplicate_username(client: TestClient, db: Session):
    make_user(db, "alice")
    res = client.post(
        "/auth/register",
        json={"username": "alice", "password": "password123", "display_name": "A", "phone": "+1"},
    )
    assert res.status_code == 409


def test_invalid_login(client: TestClient, db: Session):
    make_user(db, "alice")
    res = client.post("/auth/login", json={"username": "alice", "password": "wrong"})
    assert res.status_code == 401


def test_phone_only_registration_otp_and_login(client: TestClient):
    phone = "+15551234567"
    registered = client.post(
        "/auth/register",
        json={"phone": phone, "password": "password123", "display_name": "Phone User"},
    )
    assert registered.status_code == 200, registered.text
    internal_username = registered.json()["username"]
    assert internal_username.startswith("phone_")
    assert internal_username != phone

    otp = client.post("/auth/verify-otp", json={"username": internal_username, "otp": "123456"})
    assert otp.status_code == 200, otp.text

    login = client.post("/auth/login", json={"username": phone, "password": "password123"})
    assert login.status_code == 200, login.text
    me = client.get("/auth/me", headers={"Authorization": f"Bearer {login.json()['access_token']}"})
    assert me.status_code == 200
    assert me.json()["phone"] == phone


def test_registration_requires_username_or_phone(client: TestClient):
    res = client.post(
        "/auth/register",
        json={"username": "", "phone": "", "password": "password123", "display_name": "No ID"},
    )
    assert res.status_code == 422


def test_registration_rejects_whitespace_only_display_name(client: TestClient):
    res = client.post(
        "/auth/register",
        json={"username": "spacedname", "password": "password123", "display_name": "   "},
    )
    assert res.status_code == 422


def test_profile_update_rejects_whitespace_only_display_name(client: TestClient, db: Session):
    user = make_user(db, "alice")
    token = login(client, "alice")
    res = client.patch(
        "/auth/me",
        json={"display_name": "   "},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res.status_code == 422
    db.refresh(user)
    assert user.display_name == "Alice"

    updated = client.patch(
        "/auth/me",
        json={"display_name": "  New Display Name  "},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert updated.status_code == 200
    assert updated.json()["display_name"] == "New Display Name"


def test_login_accepts_phone_number(client: TestClient, db: Session):
    user = make_user(db, "alice")
    res = client.post("/auth/login", json={"username": user.phone, "password": "password123"})
    assert res.status_code == 200, res.text
