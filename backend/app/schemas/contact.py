from pydantic import BaseModel

from app.schemas.user import UserPublic


class ContactCreate(BaseModel):
    user_id: int | None = None
    username: str | None = None


class ContactOut(BaseModel):
    id: int
    created_at: str
    user: UserPublic
