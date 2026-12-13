from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database import get_db
from app.models.user import User
from app.schemas.conversation import DirectCreate
from app.services import conversation_service, message_service
from app.services.serializers import serialize_conversation

router = APIRouter(prefix="/conversations", tags=["conversations"])


@router.get("")
def list_conversations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return conversation_service.list_conversations(db, user.id)


@router.post("/direct")
def create_direct(body: DirectCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return conversation_service.get_or_create_direct(db, user, body.user_id, body.username)


@router.get("/{conversation_id}")
def get_conversation(conversation_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    conversation_service.require_membership(db, conversation_id, user.id)
    conversation = conversation_service.load_conversation(db, conversation_id)
    return serialize_conversation(db, conversation, user.id)


@router.get("/{conversation_id}/messages")
def get_messages(
    conversation_id: int,
    before_id: int | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return message_service.list_messages(db, user.id, conversation_id, before_id, limit)


@router.post("/{conversation_id}/read")
def mark_read(conversation_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return conversation_service.mark_read(db, user.id, conversation_id)
