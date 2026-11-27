from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import require_any, require_staff
from app.models import StudioClass, User

router = APIRouter(prefix="/classes", tags=["classes"])


class ClassIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = ""
    discipline: str = Field(min_length=1, max_length=80)
    default_duration_min: int = Field(gt=0, le=600)
    default_capacity: int = Field(gt=0, le=500)


class ClassOut(ClassIn):
    model_config = ConfigDict(from_attributes=True)
    id: int
    archived_at: datetime | None


def _get_or_404(db: Session, class_id: int) -> StudioClass:
    obj = db.get(StudioClass, class_id)
    if not obj:
        raise HTTPException(404, "Class not found")
    return obj


@router.get("", response_model=list[ClassOut])
def list_classes(
    include_archived: bool = False,
    db: Session = Depends(get_db),
    _: User = Depends(require_any),
):
    q = select(StudioClass).order_by(StudioClass.title)
    if not include_archived:
        q = q.where(StudioClass.archived_at.is_(None))
    return db.scalars(q).all()


@router.post("", response_model=ClassOut, status_code=201)
def create_class(body: ClassIn, db: Session = Depends(get_db), _: User = Depends(require_staff)):
    obj = StudioClass(**body.model_dump())
    db.add(obj)
    db.commit()
    return obj


@router.get("/{class_id}", response_model=ClassOut)
def get_class(class_id: int, db: Session = Depends(get_db), _: User = Depends(require_any)):
    return _get_or_404(db, class_id)


@router.put("/{class_id}", response_model=ClassOut)
def update_class(class_id: int, body: ClassIn, db: Session = Depends(get_db),
                 _: User = Depends(require_staff)):
    obj = _get_or_404(db, class_id)
    for k, v in body.model_dump().items():
        setattr(obj, k, v)
    db.commit()
    return obj


@router.post("/{class_id}/archive", response_model=ClassOut)
def archive_class(class_id: int, db: Session = Depends(get_db), _: User = Depends(require_staff)):
    obj = _get_or_404(db, class_id)
    if obj.archived_at is not None:
        raise HTTPException(409, "Class is already archived")
    obj.archived_at = datetime.now(timezone.utc)
    db.commit()
    return obj


@router.post("/{class_id}/restore", response_model=ClassOut)
def restore_class(class_id: int, db: Session = Depends(get_db), _: User = Depends(require_staff)):
    obj = _get_or_404(db, class_id)
    if obj.archived_at is None:
        raise HTTPException(409, "Class is not archived")
    obj.archived_at = None
    db.commit()
    return obj
