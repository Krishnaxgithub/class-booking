from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import auth, bookings, classes, members, sessions

app = FastAPI(title="Class Booking API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(classes.router)
app.include_router(sessions.router)
app.include_router(members.router)
app.include_router(bookings.router)


@app.get("/health")
def health():
    return {"ok": True}
