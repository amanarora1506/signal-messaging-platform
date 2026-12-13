from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.models.conversation import Conversation
from app.models.message import Message, MessageReceipt
from app.services.conversation_service import load_conversation, require_membership
from app.services.serializers import other_member_ids, serialize_message
from app.utils.time import utcnow


def list_messages(db: Session, user_id: int, conversation_id: int, before_id: int | None, limit: int) -> list[dict]:
    require_membership(db, conversation_id, user_id)
    conversation = load_conversation(db, conversation_id)
    query = (
        db.query(Message)
        .options(joinedload(Message.sender), joinedload(Message.receipts))
        .filter(Message.conversation_id == conversation_id)
        .order_by(Message.id.desc())
    )
    if before_id:
        query = query.filter(Message.id < before_id)
    rows = list(reversed(query.limit(min(limit, 100)).all()))
    member_ids = other_member_ids(conversation, user_id) + [user_id]
    return [serialize_message(m, user_id, member_ids) for m in rows]


def persist_message(db: Session, sender_id: int, conversation_id: int, client_message_id: str, content: str) -> Message:
    require_membership(db, conversation_id, sender_id)
    existing = (
        db.query(Message)
        .options(joinedload(Message.sender), joinedload(Message.receipts))
        .filter(Message.sender_id == sender_id, Message.client_message_id == client_message_id)
        .first()
    )
    if existing:
        if existing.conversation_id != conversation_id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Client message ID was already used in another conversation",
            )
        return existing
    trimmed = content.strip()
    if not trimmed:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Message cannot be empty")
    if len(trimmed) > 4000:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Message too long")
    message = Message(
        client_message_id=client_message_id,
        conversation_id=conversation_id,
        sender_id=sender_id,
        content=trimmed,
    )
    db.add(message)
    conversation = db.query(Conversation).filter(Conversation.id == conversation_id).first()
    if conversation:
        conversation.updated_at = utcnow()
    db.commit()
    db.refresh(message)
    return (
        db.query(Message)
        .options(joinedload(Message.sender), joinedload(Message.receipts))
        .filter(Message.id == message.id)
        .one()
    )


def upsert_receipt(db: Session, user_id: int, message_id: int, status: str) -> Message:
    message = (
        db.query(Message)
        .options(joinedload(Message.sender), joinedload(Message.receipts))
        .filter(Message.id == message_id)
        .first()
    )
    if message is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Message not found")
    require_membership(db, message.conversation_id, user_id)
    if message.sender_id == user_id:
        return message
    if status not in {"delivered", "read"}:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid receipt status")
    receipt = (
        db.query(MessageReceipt)
        .filter(MessageReceipt.message_id == message_id, MessageReceipt.user_id == user_id)
        .first()
    )
    rank = {"delivered": 1, "read": 2}
    if receipt is None:
        receipt = MessageReceipt(message_id=message_id, user_id=user_id, status=status, updated_at=utcnow())
        db.add(receipt)
    elif rank[status] > rank.get(receipt.status, 0):
        receipt.status = status
        receipt.updated_at = utcnow()
    db.commit()
    return (
        db.query(Message)
        .options(joinedload(Message.sender), joinedload(Message.receipts))
        .filter(Message.id == message_id)
        .one()
    )
