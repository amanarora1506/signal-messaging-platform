from sqlalchemy.orm import Session

from app.models.conversation import Conversation, ConversationMember
from app.models.message import Message, MessageReceipt
from app.models.user import User
from app.utils.time import isoformat


def user_public(user: User) -> dict:
    return {
        "id": user.id,
        "username": user.username,
        "display_name": user.display_name,
        "avatar_url": user.avatar_url,
        "avatar_color": user.avatar_color,
        "is_online": user.is_online,
        "last_seen_at": isoformat(user.last_seen_at),
    }


def me_payload(user: User) -> dict:
    data = user_public(user)
    data["phone"] = user.phone
    data["is_verified"] = user.is_verified
    return data


def member_payload(member: ConversationMember) -> dict:
    return {
        "user": user_public(member.user),
        "role": member.role,
        "joined_at": isoformat(member.joined_at),
        "is_active": member.is_active,
    }


def message_status_for_viewer(message: Message, viewer_id: int, other_member_ids: list[int]) -> str:
    if message.sender_id != viewer_id:
        return "received"
    targets = [uid for uid in other_member_ids if uid != message.sender_id]
    if not targets:
        return "sent"
    receipts = {r.user_id: r.status for r in message.receipts}
    if targets and all(receipts.get(uid) == "read" for uid in targets):
        return "read"
    if targets and all(receipts.get(uid) in {"delivered", "read"} for uid in targets):
        return "delivered"
    return "sent"


def serialize_message(message: Message, viewer_id: int, other_member_ids: list[int]) -> dict:
    return {
        "id": message.id,
        "client_message_id": message.client_message_id,
        "conversation_id": message.conversation_id,
        "sender_id": message.sender_id,
        "sender_display_name": message.sender.display_name if message.sender else "",
        "content": "" if message.deleted else message.content,
        "created_at": isoformat(message.created_at),
        "deleted": message.deleted,
        "status": message_status_for_viewer(message, viewer_id, other_member_ids),
        "receipts": [
            {"user_id": r.user_id, "status": r.status, "updated_at": isoformat(r.updated_at)}
            for r in message.receipts
        ],
    }


def active_members(conversation: Conversation) -> list[ConversationMember]:
    return [m for m in conversation.members if m.is_active]


def other_member_ids(conversation: Conversation, user_id: int) -> list[int]:
    return [m.user_id for m in active_members(conversation) if m.user_id != user_id]


def serialize_conversation(db: Session, conversation: Conversation, user_id: int) -> dict:
    members = active_members(conversation)
    last_message = (
        db.query(Message)
        .filter(Message.conversation_id == conversation.id)
        .order_by(Message.created_at.desc(), Message.id.desc())
        .first()
    )
    membership = next((m for m in conversation.members if m.user_id == user_id), None)
    unread_count = 0
    if membership:
        q = db.query(Message).filter(
            Message.conversation_id == conversation.id,
            Message.sender_id != user_id,
            Message.deleted.is_(False),
        )
        if membership.last_read_at is not None:
            q = q.filter(Message.created_at > membership.last_read_at)
        unread_count = q.count()

    other_user = None
    if conversation.type == "direct":
        other = next((m.user for m in members if m.user_id != user_id), None)
        if other is None and len(members) == 1 and members[0].user_id == user_id:
            other = members[0].user
        if other:
            other_user = user_public(other)

    last_out = None
    if last_message:
        last_out = {
            "id": last_message.id,
            "content": "" if last_message.deleted else last_message.content,
            "sender_id": last_message.sender_id,
            "created_at": isoformat(last_message.created_at),
        }

    return {
        "id": conversation.id,
        "type": conversation.type,
        "name": conversation.name,
        "avatar_url": conversation.avatar_url,
        "avatar_color": conversation.avatar_color,
        "updated_at": isoformat(conversation.updated_at) or isoformat(conversation.created_at),
        "unread_count": unread_count,
        "last_message": last_out,
        "other_user": other_user,
        "members": [member_payload(m) for m in members],
        "created_by": conversation.created_by,
    }
