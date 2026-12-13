from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database import get_db
from app.models.user import User
from app.schemas.message import ReceiptUpdate
from app.services import conversation_service, message_service
from app.services.serializers import serialize_message

router = APIRouter(prefix="/messages", tags=["messages"])


@router.post("/{message_id}/receipt")
def update_receipt(
    message_id: int,
    body: ReceiptUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    message = message_service.upsert_receipt(db, user.id, message_id, body.status)
    conversation = conversation_service.load_conversation(db, message.conversation_id)
    member_ids = [m.user_id for m in conversation.members if m.is_active]
    return serialize_message(message, user.id, member_ids)
