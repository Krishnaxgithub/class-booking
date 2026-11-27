"""Look up ids by name so the smoke scripts work on any database."""
from sqlalchemy import select

from app.db import SessionLocal
from app.models import Room, StudioClass, User


def _room(db, name):
    room = db.scalar(select(Room).where(Room.name == name))
    if not room:
        room = Room(name=name)
        db.add(room)
        db.flush()
    return room.id


with SessionLocal() as _db:
    ROOM_A = _room(_db, "Test Room A")
    ROOM_B = _room(_db, "Test Room B")
    INSTR_A = _db.scalar(select(User.id).where(User.email == "asha@pulsestudio.com"))
    INSTR_B = _db.scalar(select(User.id).where(User.email == "dev@pulsestudio.com"))
    STAFF_ID = _db.scalar(select(User.id).where(User.email == "staff@pulsestudio.com"))
    CLASS_ID = _db.scalar(select(StudioClass.id).where(StudioClass.title == "Morning Vinyasa"))
    _db.commit()
