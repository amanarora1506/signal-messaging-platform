from pydantic import BaseModel, Field, field_validator

from app.schemas.user import UserPublic


class DirectCreate(BaseModel):
    user_id: int | None = None
    username: str | None = None


class GroupCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    member_ids: list[int] = Field(min_length=1)
    avatar_color: str | None = None

    @field_validator("name", mode="before")
    @classmethod
    def trim_name(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value


class GroupUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    avatar_color: str | None = None

    @field_validator("name", mode="before")
    @classmethod
    def trim_name(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value


class AddMemberRequest(BaseModel):
    user_id: int


class MemberOut(BaseModel):
    user: UserPublic
    role: str
    joined_at: str
    is_active: bool


class LastMessageOut(BaseModel):
    id: int
    content: str
    sender_id: int
    created_at: str


class ConversationListItem(BaseModel):
    id: int
    type: str
    name: str | None
    avatar_url: str | None
    avatar_color: str
    updated_at: str
    unread_count: int
    last_message: LastMessageOut | None
    other_user: UserPublic | None
    members: list[MemberOut]


class ConversationDetail(ConversationListItem):
    created_by: int | None
