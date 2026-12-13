from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database import get_db
from app.models.user import User
from app.services import contact_service

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/search")
def search(q: str = Query(default=""), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return contact_service.search_users(db, q, user.id)
