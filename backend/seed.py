from sqlalchemy import select

from app.db import SessionLocal
from app.models import Role, Room, User
from app.security import hash_password

USERS = [
    ("Studio Admin", "staff@pulsestudio.com", "Staff123!", Role.staff),
    ("Asha Rao", "asha@pulsestudio.com", "Teach123!", Role.instructor),
    ("Dev Malhotra", "dev@pulsestudio.com", "Teach123!", Role.instructor),
]
ROOMS = ["Studio A", "Studio B", "Mat Room"]


def run():
    with SessionLocal() as db:
        for name, email, pw, role in USERS:
            if not db.scalar(select(User).where(User.email == email)):
                db.add(User(name=name, email=email, password_hash=hash_password(pw), role=role))
        for r in ROOMS:
            if not db.scalar(select(Room).where(Room.name == r)):
                db.add(Room(name=r))
        db.commit()
    print("seeded")


if __name__ == "__main__":
    run()
