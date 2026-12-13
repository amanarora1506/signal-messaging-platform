"""Idempotent seed: demo users, contacts, DMs, a group, and history."""

from datetime import timedelta

from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.database import Base, SessionLocal, engine
from app.models.contact import Contact
from app.models.conversation import Conversation, ConversationMember
from app.models.message import Message, MessageReceipt
from app.models.user import User
from app.services.conversation_service import direct_key_for
from app.utils.time import utcnow

DEMO_PASSWORD = "password123"
COLORS = ["ultramarine", "teal", "forest", "plum", "vermilion", "indigo"]


def get_or_create_user(db: Session, username: str, display_name: str, phone: str, color: str) -> User:
    user = db.query(User).filter(User.username == username).first()
    if user:
        return user
    user = User(
        username=username,
        phone=phone,
        password_hash=hash_password(DEMO_PASSWORD),
        display_name=display_name,
        avatar_color=color,
        is_verified=True,
        is_online=False,
        last_seen_at=utcnow() - timedelta(minutes=8),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def ensure_contact(db: Session, owner_id: int, other_id: int) -> None:
    exists = (
        db.query(Contact)
        .filter(Contact.owner_id == owner_id, Contact.contact_user_id == other_id)
        .first()
    )
    if not exists:
        db.add(Contact(owner_id=owner_id, contact_user_id=other_id))


def ensure_direct(db: Session, a: User, b: User) -> Conversation:
    key = direct_key_for(a.id, b.id)
    conv = db.query(Conversation).filter(Conversation.direct_key == key).first()
    if conv:
        return conv
    conv = Conversation(type="direct", created_by=a.id, direct_key=key, avatar_color=b.avatar_color)
    db.add(conv)
    db.flush()
    db.add_all(
        [
            ConversationMember(conversation_id=conv.id, user_id=a.id, role="member"),
            ConversationMember(conversation_id=conv.id, user_id=b.id, role="member"),
        ]
    )
    db.commit()
    db.refresh(conv)
    return conv


def ensure_message(
    db: Session,
    conversation: Conversation,
    sender: User,
    client_id: str,
    content: str,
    minutes_ago: int,
    receipts: list[tuple[int, str]],
) -> None:
    existing = (
        db.query(Message)
        .filter(Message.sender_id == sender.id, Message.client_message_id == client_id)
        .first()
    )
    if existing:
        return
    created = utcnow() - timedelta(minutes=minutes_ago)
    message = Message(
        client_message_id=client_id,
        conversation_id=conversation.id,
        sender_id=sender.id,
        content=content,
        created_at=created,
    )
    db.add(message)
    db.flush()
    for user_id, status in receipts:
        db.add(MessageReceipt(message_id=message.id, user_id=user_id, status=status, updated_at=created))
    conversation.updated_at = created
    member = (
        db.query(ConversationMember)
        .filter(ConversationMember.conversation_id == conversation.id, ConversationMember.user_id == sender.id)
        .first()
    )
    if member:
        member.last_read_at = created


def seed() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        alice = get_or_create_user(db, "alice", "Alice Johnson", "+15550101", COLORS[0])
        bob = get_or_create_user(db, "bob", "Bob Martinez", "+15550102", COLORS[1])
        carol = get_or_create_user(db, "carol", "Carol Nguyen", "+15550103", COLORS[2])
        dave = get_or_create_user(db, "dave", "Dave Patel", "+15550104", COLORS[3])
        eve = get_or_create_user(db, "eve", "Eve Okonkwo", "+15550105", COLORS[4])

        pairs = [
            (alice, bob),
            (alice, carol),
            (alice, dave),
            (bob, carol),
            (carol, dave),
        ]
        for owner, other in pairs:
            ensure_contact(db, owner.id, other.id)
            ensure_contact(db, other.id, owner.id)
        db.commit()

        dm_ab = ensure_direct(db, alice, bob)
        dm_ac = ensure_direct(db, alice, carol)
        dm_ad = ensure_direct(db, alice, dave)

        ensure_message(db, dm_ab, alice, "seed-ab-1", "Hey Bob — are you around?", 120, [(bob.id, "read")])
        ensure_message(db, dm_ab, bob, "seed-ab-2", "Yes, just finished a meeting. What's up?", 110, [(alice.id, "read")])
        ensure_message(db, dm_ab, alice, "seed-ab-3", "Want to review the demo notes tonight?", 90, [(bob.id, "read")])
        ensure_message(db, dm_ab, bob, "seed-ab-4", "Sounds good. I'll send the latest draft.", 4, [(alice.id, "delivered")])

        ensure_message(db, dm_ac, carol, "seed-ac-1", "The office keys are with reception.", 1440, [(alice.id, "read")])
        ensure_message(db, dm_ac, alice, "seed-ac-2", "Got it, thanks Carol.", 1400, [(carol.id, "read")])

        ensure_message(db, dm_ad, dave, "seed-ad-1", "Can you add me to the weekend group?", 30, [])

        group = db.query(Conversation).filter(Conversation.type == "group", Conversation.name == "Weekend Plans").first()
        if not group:
            group = Conversation(
                type="group",
                name="Weekend Plans",
                created_by=alice.id,
                avatar_color="indigo",
            )
            db.add(group)
            db.flush()
            db.add_all(
                [
                    ConversationMember(conversation_id=group.id, user_id=alice.id, role="admin"),
                    ConversationMember(conversation_id=group.id, user_id=bob.id, role="member"),
                    ConversationMember(conversation_id=group.id, user_id=carol.id, role="member"),
                    ConversationMember(conversation_id=group.id, user_id=eve.id, role="member"),
                ]
            )
            db.commit()
            db.refresh(group)

        ensure_message(
            db,
            group,
            alice,
            "seed-g-1",
            "Anyone free for a hike on Saturday?",
            200,
            [(bob.id, "read"), (carol.id, "read"), (eve.id, "delivered")],
        )
        ensure_message(
            db,
            group,
            bob,
            "seed-g-2",
            "I'm in. Let's leave around 8.",
            180,
            [(alice.id, "read"), (carol.id, "read"), (eve.id, "delivered")],
        )
        ensure_message(
            db,
            group,
            carol,
            "seed-g-3",
            "I'll bring snacks.",
            20,
            [(alice.id, "delivered"), (bob.id, "delivered")],
        )
        db.commit()
        print("Seed complete. Demo password for all users: password123")
        print("Users: alice, bob, carol, dave, eve")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
