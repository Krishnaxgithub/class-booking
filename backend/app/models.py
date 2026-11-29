import enum
from datetime import date, datetime

from sqlalchemy import (CheckConstraint, Date, DateTime, Enum, ForeignKey, Index,
                        Integer, String, Text, func, text)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


def _enum(e):
    # stored as readable varchar + CHECK constraint, not a native PG enum
    return Enum(e, native_enum=False, create_constraint=True, length=20,
                values_callable=lambda x: [m.value for m in x])


class Role(str, enum.Enum):
    staff = "staff"
    instructor = "instructor"


class BookingStatus(str, enum.Enum):
    booked = "booked"
    waitlisted = "waitlisted"
    cancelled = "cancelled"
    attended = "attended"
    no_show = "no_show"


class EventType(str, enum.Enum):
    created = "created"
    status_change = "status_change"
    note = "note"


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(255), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[Role] = mapped_column(_enum(Role))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class StudioClass(Base):
    __tablename__ = "classes"
    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text, default="")
    discipline: Mapped[str] = mapped_column(String(80))
    default_duration_min: Mapped[int] = mapped_column(Integer)
    default_capacity: Mapped[int] = mapped_column(Integer)
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    sessions: Mapped[list["ClassSession"]] = relationship(back_populates="studio_class")
    __table_args__ = (
        CheckConstraint("default_duration_min > 0", name="ck_class_duration_pos"),
        CheckConstraint("default_capacity > 0", name="ck_class_capacity_pos"),
    )


class Room(Base):
    __tablename__ = "rooms"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80), unique=True)


class SessionInstructor(Base):
    """Co-instructors: many-to-many between sessions and instructor users."""
    __tablename__ = "session_instructors"
    session_id: Mapped[int] = mapped_column(
        ForeignKey("sessions.id", ondelete="CASCADE"), primary_key=True)
    instructor_id: Mapped[int] = mapped_column(ForeignKey("users.id"), primary_key=True)


class ClassSession(Base):
    __tablename__ = "sessions"
    id: Mapped[int] = mapped_column(primary_key=True)
    class_id: Mapped[int] = mapped_column(ForeignKey("classes.id"))
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))  # stored in UTC
    duration_min: Mapped[int] = mapped_column(Integer)
    capacity: Mapped[int] = mapped_column(Integer)
    room_id: Mapped[int] = mapped_column(ForeignKey("rooms.id"))
    primary_instructor_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    studio_class: Mapped[StudioClass] = relationship(back_populates="sessions")
    room: Mapped[Room] = relationship()
    primary_instructor: Mapped[User] = relationship(foreign_keys=[primary_instructor_id])
    co_instructors: Mapped[list[User]] = relationship(secondary="session_instructors")
    __table_args__ = (
        CheckConstraint("duration_min > 0", name="ck_session_duration_pos"),
        CheckConstraint("capacity > 0", name="ck_session_capacity_pos"),
        Index("ix_sessions_starts_at", "starts_at"),
    )


class Member(Base):
    __tablename__ = "members"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(255), unique=True)
    membership_expires_on: Mapped[date] = mapped_column(Date)
    mobile: Mapped[str | None] = mapped_column(String(20))


class Booking(Base):
    __tablename__ = "bookings"
    id: Mapped[int] = mapped_column(primary_key=True)
    member_id: Mapped[int] = mapped_column(ForeignKey("members.id"))
    session_id: Mapped[int] = mapped_column(ForeignKey("sessions.id"))
    status: Mapped[BookingStatus] = mapped_column(_enum(BookingStatus))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    member: Mapped[Member] = relationship()
    session: Mapped[ClassSession] = relationship()
    __table_args__ = (
        # a member cannot hold two live bookings for the same session
        Index("uq_active_booking", "member_id", "session_id", unique=True,
              postgresql_where=text("status IN ('booked','waitlisted')")),
        Index("ix_bookings_session_status", "session_id", "status"),
    )


class BookingEvent(Base):
    """Append-only history. A DB trigger (added in the migration) blocks UPDATE and DELETE."""
    __tablename__ = "booking_events"
    id: Mapped[int] = mapped_column(primary_key=True)
    booking_id: Mapped[int] = mapped_column(ForeignKey("bookings.id"), index=True)
    event_type: Mapped[EventType] = mapped_column(_enum(EventType))
    old_status: Mapped[str | None] = mapped_column(String(20))
    new_status: Mapped[str | None] = mapped_column(String(20))
    actor_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))  # null = system
    note: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class AlertDismissal(Base):
    """Tied to a specific expiry date, so a new date re-arms the alert."""
    __tablename__ = "alert_dismissals"
    member_id: Mapped[int] = mapped_column(ForeignKey("members.id"), primary_key=True)
    dismissed_expiry_date: Mapped[date] = mapped_column(Date, primary_key=True)
    dismissed_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    dismissed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
