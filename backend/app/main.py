from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.routers import alerts, auth, bookings, classes, dashboard, exports, lookups, members, schedule, sessions

app = FastAPI(title="Class Booking API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def no_store(request, call_next):
    """API responses are per-user, so no proxy or CDN may cache them."""
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    return response


app.include_router(auth.router)
app.include_router(classes.router)
app.include_router(lookups.router)
app.include_router(sessions.router)
app.include_router(members.router)
app.include_router(bookings.router)
app.include_router(schedule.router)
app.include_router(exports.router)
app.include_router(alerts.router)
app.include_router(dashboard.router)


@app.get("/health")
def health():
    return {"ok": True}
