import hashlib

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User


def register_user(db: Session, username: str, password: str, display_name: str, phone: str | None) -> User:
    normalized_username = username.strip() if username and username.strip() else None
    normalized_phone = phone.strip() if phone and phone.strip() else None
    if normalized_username and db.query(User).filter(User.username == normalized_username).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username already taken")
    if normalized_phone and db.query(User).filter(User.phone == normalized_phone).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Phone already registered")
    if normalized_username is None and normalized_phone is None:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="A username or phone number is required")

    # The existing users table requires a username. Phone-only registrations
    # receive a stable non-phone identifier for JWT subjects and relationships.
    account_username = normalized_username or f"phone_{hashlib.sha256(normalized_phone.encode()).hexdigest()[:24]}"
    if db.query(User).filter(User.username == account_username).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Unable to allocate account identifier")

    user = User(
        username=account_username,
        phone=normalized_phone,
        password_hash=hash_password(password),
        display_name=display_name.strip(),
        is_verified=False,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def verify_otp(db: Session, username: str, otp: str) -> User:
    user = db.query(User).filter(User.username == username).first()
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    if otp != settings.fixed_otp:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid verification code")
    user.is_verified = True
    db.commit()
    db.refresh(user)
    return user


def authenticate(db: Session, identifier: str, password: str) -> str:
    normalized_identifier = identifier.strip()
    user = db.query(User).filter(User.username == normalized_identifier).first()
    if user is None:
        user = db.query(User).filter(User.phone == normalized_identifier).first()
    if user is None or not verify_password(password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid username or phone number or password")
    if not user.is_verified:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Phone verification required")
    return create_access_token(user.username)


def update_profile(db: Session, user: User, display_name: str | None, avatar_url: str | None, avatar_color: str | None) -> User:
    if display_name is not None:
        user.display_name = display_name.strip()
    if avatar_url is not None:
        user.avatar_url = avatar_url
    if avatar_color is not None:
        user.avatar_color = avatar_color
    db.commit()
    db.refresh(user)
    return user
