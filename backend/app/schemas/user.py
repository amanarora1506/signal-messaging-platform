from pydantic import BaseModel


class UserPublic(BaseModel):
    id: int
    username: str
    display_name: str
    avatar_url: str | None
    avatar_color: str
    is_online: bool
    last_seen_at: str | None

    model_config = {"from_attributes": True}


class MeResponse(UserPublic):
    phone: str | None
    is_verified: bool
