from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import require_staff
from app.models import Member, User

router = APIRouter(prefix="/members", tags=["members"])


class MemberIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    membership_expires_on: date


class MemberOut(MemberIn):
    model_config = ConfigDict(from_attributes=True)
    id: int


def _email_taken(db: Session, email: str, exclude_id: int | None = None) -> bool:
    q = select(Member.id).where(Member.email == email.lower())
    if exclude_id:
        q = q.where(Member.id != exclude_id)
    return db.scalar(q) is not None


@router.get("", response_model=list[MemberOut])
def list_members(db: Session = Depends(get_db), _: User = Depends(require_staff)):
    return db.scalars(select(Member).order_by(Member.name)).all()


@router.post("", response_model=MemberOut, status_code=201)
def create_member(body: MemberIn, db: Session = Depends(get_db), _: User = Depends(require_staff)):
    if _email_taken(db, body.email):
        raise HTTPException(409, "A member with this email already exists")
    m = Member(name=body.name, email=body.email.lower(),
               membership_expires_on=body.membership_expires_on)
    db.add(m)
    db.commit()
    return m


@router.get("/{member_id}", response_model=MemberOut)
def get_member(member_id: int, db: Session = Depends(get_db), _: User = Depends(require_staff)):
    m = db.get(Member, member_id)
    if not m:
        raise HTTPException(404, "Member not found")
    return m


@router.put("/{member_id}", response_model=MemberOut)
def update_member(member_id: int, body: MemberIn, db: Session = Depends(get_db),
                  _: User = Depends(require_staff)):
    m = db.get(Member, member_id)
    if not m:
        raise HTTPException(404, "Member not found")
    if _email_taken(db, body.email, exclude_id=m.id):
        raise HTTPException(409, "A member with this email already exists")
    m.name, m.email = body.name, body.email.lower()
    m.membership_expires_on = body.membership_expires_on
    db.commit()
    return m
