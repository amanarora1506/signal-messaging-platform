from fastapi import HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models.contact import Contact
from app.models.user import User
from app.services.serializers import user_public
from app.utils.time import isoformat


def search_users(db: Session, q: str, current_id: int) -> list[dict]:
    query = q.strip()
    if len(query) < 1:
        return []
    users = (
        db.query(User)
        .filter(User.id != current_id, User.is_verified.is_(True))
        .filter(
            or_(
                User.username.ilike(f"%{query}%"),
                User.display_name.ilike(f"%{query}%"),
                User.phone.ilike(f"%{query}%"),
            )
        )
        .limit(20)
        .all()
    )
    return [user_public(u) for u in users]


def list_contacts(db: Session, owner_id: int) -> list[dict]:
    rows = db.query(Contact).filter(Contact.owner_id == owner_id).all()
    return [
        {"id": c.id, "created_at": isoformat(c.created_at), "user": user_public(c.contact_user)}
        for c in rows
    ]


def add_contact(db: Session, owner: User, user_id: int | None, username: str | None) -> dict:
    target: User | None = None
    if user_id is not None:
        target = db.query(User).filter(User.id == user_id).first()
    elif username:
        target = db.query(User).filter(User.username == username).first()
    if target is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    if target.id == owner.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot add yourself")
    existing = (
        db.query(Contact)
        .filter(Contact.owner_id == owner.id, Contact.contact_user_id == target.id)
        .first()
    )
    if existing:
        return {"id": existing.id, "created_at": isoformat(existing.created_at), "user": user_public(target)}
    contact = Contact(owner_id=owner.id, contact_user_id=target.id)
    db.add(contact)
    db.commit()
    db.refresh(contact)
    return {"id": contact.id, "created_at": isoformat(contact.created_at), "user": user_public(target)}


def remove_contact(db: Session, owner_id: int, contact_id: int) -> None:
    contact = db.query(Contact).filter(Contact.id == contact_id, Contact.owner_id == owner_id).first()
    if contact is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contact not found")
    db.delete(contact)
    db.commit()
