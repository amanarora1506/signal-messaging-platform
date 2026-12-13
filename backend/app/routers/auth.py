from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database import get_db
from app.models.user import User
from app.schemas.auth import (
    LoginRequest,
    ProfileUpdateRequest,
    RegisterRequest,
    TokenResponse,
    VerifyOtpRequest,
)
from app.services import auth_service
from app.services.serializers import me_payload

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register")
def register(body: RegisterRequest, db: Session = Depends(get_db)):
    user = auth_service.register_user(db, body.username, body.password, body.display_name, body.phone)
    return {"id": user.id, "username": user.username, "otp_required": True, "hint": "Use the fixed development OTP"}


@router.post("/verify-otp", response_model=TokenResponse)
def verify_otp(body: VerifyOtpRequest, db: Session = Depends(get_db)):
    user = auth_service.verify_otp(db, body.username, body.otp)
    from app.core.security import create_access_token

    return TokenResponse(access_token=create_access_token(user.username))


@router.post("/login", response_model=TokenResponse)
def login(body: LoginRequest, db: Session = Depends(get_db)):
    token = auth_service.authenticate(db, body.username, body.password)
    return TokenResponse(access_token=token)


@router.post("/logout")
def logout(_user: User = Depends(get_current_user)):
    return {"ok": True}


@router.get("/me")
def me(user: User = Depends(get_current_user)):
    return me_payload(user)


@router.patch("/me")
def update_me(body: ProfileUpdateRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    updated = auth_service.update_profile(db, user, body.display_name, body.avatar_url, body.avatar_color)
    return me_payload(updated)
