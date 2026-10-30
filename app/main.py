from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from sqlalchemy.dialects.postgresql import insert
from .database import Base, engine, SessionLocal
from .models import Colony
from .routers import missions, colony, health
from .services.policy import RuleViolation

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Compose waits for PostgreSQL's health check before starting this process.
    # create_all creates missing tables; it is NOT a schema migration tool.
    Base.metadata.create_all(engine)
    with SessionLocal.begin() as db:
        db.execute(insert(Colony).values(
            id=1, name="Ares Outpost", energy=100, credits=0
        ).on_conflict_do_nothing(index_elements=["id"]))
    yield
    engine.dispose()

app = FastAPI(
    title="Mars Mission Control", version="1.0.0",
    description="Mission CRUD, colony resources, and transactional mission actions.",
    lifespan=lifespan,
)

@app.exception_handler(RuleViolation)
async def rule_violation(request: Request, exc: RuleViolation):
    return JSONResponse(status_code=409, content={"detail": str(exc)})

app.include_router(health.router)
app.include_router(missions.router)
app.include_router(colony.router)
