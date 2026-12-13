from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.models.conversation import Conversation, ConversationMember
from app.models.user import User
from app.services.serializers import serialize_conversation
from app.utils.time import utcnow


def direct_key_for(a: int, b: int) -> str:
    low, high = sorted((a, b))
    return f"direct:{low}:{high}"


def get_membership(db: Session, conversation_id: int, user_id: int) -> ConversationMember | None:
    return (
        db.query(ConversationMember)
        .filter(
            ConversationMember.conversation_id == conversation_id,
            ConversationMember.user_id == user_id,
            ConversationMember.is_active.is_(True),
        )
        .first()
    )


def require_membership(db: Session, conversation_id: int, user_id: int) -> ConversationMember:
    member = get_membership(db, conversation_id, user_id)
    if member is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not a conversation member")
    return member


def load_conversation(db: Session, conversation_id: int) -> Conversation:
    conversation = (
        db.query(Conversation)
        .options(joinedload(Conversation.members).joinedload(ConversationMember.user))
        .filter(Conversation.id == conversation_id)
        .first()
    )
    if conversation is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
    return conversation


def list_conversations(db: Session, user_id: int) -> list[dict]:
    memberships = (
        db.query(ConversationMember)
        .filter(ConversationMember.user_id == user_id, ConversationMember.is_active.is_(True))
        .all()
    )
    ids = [m.conversation_id for m in memberships]
    if not ids:
        return []
    conversations = (
        db.query(Conversation)
        .options(joinedload(Conversation.members).joinedload(ConversationMember.user))
        .filter(Conversation.id.in_(ids))
        .all()
    )
    payload = [serialize_conversation(db, c, user_id) for c in conversations]
    payload.sort(key=lambda item: item["updated_at"] or "", reverse=True)
    return payload


def get_or_create_direct(db: Session, owner: User, user_id: int | None, username: str | None) -> dict:
    target: User | None = None
    if user_id is not None:
        target = db.query(User).filter(User.id == user_id).first()
    elif username:
        target = db.query(User).filter(User.username == username).first()
    if target is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    key = direct_key_for(owner.id, target.id)
    existing = db.query(Conversation).filter(Conversation.direct_key == key).first()
    if existing:
        for uid in (owner.id, target.id):
            member = (
                db.query(ConversationMember)
                .filter(ConversationMember.conversation_id == existing.id, ConversationMember.user_id == uid)
                .first()
            )
            if member and not member.is_active:
                member.is_active = True
        db.commit()
        conversation = load_conversation(db, existing.id)
        return serialize_conversation(db, conversation, owner.id)

    conversation = Conversation(type="direct", created_by=owner.id, direct_key=key, avatar_color=target.avatar_color)
    db.add(conversation)
    db.flush()
    members = [ConversationMember(conversation_id=conversation.id, user_id=owner.id, role="member")]
    if target.id != owner.id:
        members.append(ConversationMember(conversation_id=conversation.id, user_id=target.id, role="member"))
    db.add_all(members)
    db.commit()
    conversation = load_conversation(db, conversation.id)
    return serialize_conversation(db, conversation, owner.id)


def create_group(db: Session, owner: User, name: str, member_ids: list[int], avatar_color: str | None) -> dict:
    normalized_name = name.strip()
    if not normalized_name:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Group name is required")

    unique_ids = []
    for uid in member_ids:
        if uid != owner.id and uid not in unique_ids:
            unique_ids.append(uid)
    if not unique_ids:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="At least one other group member is required",
        )
    users = db.query(User).filter(User.id.in_(unique_ids)).all() if unique_ids else []
    if len(users) != len(unique_ids):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="One or more members not found")

    conversation = Conversation(
        type="group",
        name=normalized_name,
        created_by=owner.id,
        avatar_color=avatar_color or "ultramarine",
    )
    db.add(conversation)
    db.flush()
    db.add(ConversationMember(conversation_id=conversation.id, user_id=owner.id, role="admin"))
    for user in users:
        db.add(ConversationMember(conversation_id=conversation.id, user_id=user.id, role="member"))
    db.commit()
    conversation = load_conversation(db, conversation.id)
    return serialize_conversation(db, conversation, owner.id)


def update_group(db: Session, user: User, conversation_id: int, name: str | None, avatar_color: str | None) -> dict:
    member = require_membership(db, conversation_id, user.id)
    if member.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin only")
    conversation = load_conversation(db, conversation_id)
    if conversation.type != "group":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Not a group")
    if name is not None:
        conversation.name = name.strip()
    if avatar_color is not None:
        conversation.avatar_color = avatar_color
    conversation.updated_at = utcnow()
    db.commit()
    conversation = load_conversation(db, conversation_id)
    return serialize_conversation(db, conversation, user.id)


def add_group_member(db: Session, admin: User, conversation_id: int, user_id: int) -> dict:
    member = require_membership(db, conversation_id, admin.id)
    if member.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin only")
    conversation = load_conversation(db, conversation_id)
    if conversation.type != "group":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Not a group")
    target = db.query(User).filter(User.id == user_id).first()
    if target is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    existing = (
        db.query(ConversationMember)
        .filter(ConversationMember.conversation_id == conversation_id, ConversationMember.user_id == user_id)
        .first()
    )
    if existing:
        existing.is_active = True
    else:
        db.add(ConversationMember(conversation_id=conversation_id, user_id=user_id, role="member"))
    conversation.updated_at = utcnow()
    db.commit()
    conversation = load_conversation(db, conversation_id)
    return serialize_conversation(db, conversation, admin.id)


def remove_group_member(db: Session, actor: User, conversation_id: int, user_id: int) -> dict:
    actor_member = require_membership(db, conversation_id, actor.id)
    conversation = load_conversation(db, conversation_id)
    if conversation.type != "group":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Not a group")
    target_member = (
        db.query(ConversationMember)
        .filter(ConversationMember.conversation_id == conversation_id, ConversationMember.user_id == user_id)
        .first()
    )
    if target_member is None or not target_member.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Member not found")
    if actor.id != user_id and actor_member.role != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin only")
    if target_member.role == "admin":
        remaining_admins = [
            m
            for m in conversation.members
            if m.is_active and m.role == "admin" and m.user_id != user_id
        ]
        if not remaining_admins:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot remove or leave as the last admin")
    target_member.is_active = False
    conversation.updated_at = utcnow()
    db.commit()
    if actor.id == user_id:
        return {"ok": True, "left": True}
    conversation = load_conversation(db, conversation_id)
    return serialize_conversation(db, conversation, actor.id)


def mark_read(db: Session, user_id: int, conversation_id: int) -> dict:
    member = require_membership(db, conversation_id, user_id)
    member.last_read_at = utcnow()
    db.commit()
    conversation = load_conversation(db, conversation_id)
    return serialize_conversation(db, conversation, user_id)
