import re
from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator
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
    mobile: str | None = None

    @field_validator("mobile")
    @classmethod
    def _clean_mobile(cls, v):
        """Indian mobile: 10 digits starting 6-9. Spaces, dashes and a +91, 91 or 0 prefix are
        accepted. Stored as +91XXXXXXXXXX so search and tel links are consistent."""
        if v is None:
            return None
        digits = re.sub(r"[\s\-()]", "", v)
        if not digits:
            return None
        m = re.fullmatch(r"(?:\+?91|0)?([6-9]\d{9})", digits)
        if not m:
            raise ValueError("Enter a valid 10-digit Indian mobile number, with or without +91")
        return "+91" + m.group(1)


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
               mobile=body.mobile,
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
    m.mobile = body.mobile
    db.commit()
    return m
