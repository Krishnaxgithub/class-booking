import jwt
from fastapi import Cookie, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Role, User
from app.security import decode_token


def get_current_user(
    access_token: str | None = Cookie(default=None),
    db: Session = Depends(get_db),
) -> User:
    if not access_token:
        raise HTTPException(401, "Not signed in")
    try:
        payload = decode_token(access_token)
    except jwt.PyJWTError:
        raise HTTPException(401, "Session expired or invalid, please sign in again")
    user = db.get(User, int(payload["sub"]))
    if not user:
        raise HTTPException(401, "Account no longer exists")
    return user


def require_role(*roles: Role):
    """Server-side permission check. Use as a route dependency."""
    def checker(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(403, "Your role is not allowed to do this")
        return user
    return checker


require_staff = require_role(Role.staff)
require_any = require_role(Role.staff, Role.instructor)
