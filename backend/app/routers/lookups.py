from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import require_staff
from app.models import Role, Room, User

router = APIRouter(prefix="/lookups", tags=["lookups"])


@router.get("/rooms")
def list_rooms(db: Session = Depends(get_db), _: User = Depends(require_staff)):
    return [{"id": r.id, "name": r.name} for r in db.scalars(select(Room).order_by(Room.name))]


@router.get("/instructors")
def list_instructors(db: Session = Depends(get_db), _: User = Depends(require_staff)):
    q = select(User).where(User.role == Role.instructor).order_by(User.name)
    return [{"id": u.id, "name": u.name} for u in db.scalars(q)]
