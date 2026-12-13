from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database import get_db
from app.models.user import User
from app.schemas.conversation import AddMemberRequest, GroupCreate, GroupUpdate
from app.services import conversation_service
from app.services.serializers import serialize_conversation
from app.websocket.manager import manager

router = APIRouter(prefix="/groups", tags=["groups"])


async def _broadcast_group(payload: dict, member_ids: list[int]) -> None:
    await manager.broadcast_to_users(member_ids, {"event": "group.updated", "conversation": payload})


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_group(body: GroupCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    conversation = conversation_service.create_group(db, user, body.name, body.member_ids, body.avatar_color)
    member_ids = [m["user"]["id"] for m in conversation["members"]]
    await _broadcast_group(conversation, member_ids)
    return conversation


@router.get("/{group_id}")
def get_group(group_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    conversation_service.require_membership(db, group_id, user.id)
    conversation = conversation_service.load_conversation(db, group_id)
    return serialize_conversation(db, conversation, user.id)


@router.patch("/{group_id}")
async def update_group(
    group_id: int,
    body: GroupUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conversation = conversation_service.update_group(db, user, group_id, body.name, body.avatar_color)
    member_ids = [m["user"]["id"] for m in conversation["members"]]
    await _broadcast_group(conversation, member_ids)
    return conversation


@router.post("/{group_id}/members")
async def add_member(
    group_id: int,
    body: AddMemberRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conversation = conversation_service.add_group_member(db, user, group_id, body.user_id)
    member_ids = [m["user"]["id"] for m in conversation["members"]]
    await _broadcast_group(conversation, member_ids)
    return conversation


@router.delete("/{group_id}/members/{user_id}")
async def remove_member(
    group_id: int,
    user_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    result = conversation_service.remove_group_member(db, user, group_id, user_id)
    if isinstance(result, dict) and result.get("members"):
        member_ids = [m["user"]["id"] for m in result["members"]] + [user_id]
        await manager.broadcast_to_users(member_ids, {"event": "group.updated", "conversation": result})
    return result
