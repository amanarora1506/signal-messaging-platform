from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database import get_db
from app.models.user import User
from app.schemas.contact import ContactCreate
from app.services import contact_service

router = APIRouter(prefix="/contacts", tags=["contacts"])


@router.get("")
def list_contacts(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return contact_service.list_contacts(db, user.id)


@router.post("", status_code=status.HTTP_201_CREATED)
def add_contact(body: ContactCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return contact_service.add_contact(db, user, body.user_id, body.username)


@router.delete("/{contact_id}")
def delete_contact(contact_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    contact_service.remove_contact(db, user.id, contact_id)
    return {"ok": True}
