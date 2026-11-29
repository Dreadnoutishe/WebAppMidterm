from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from .database import engine
from .routers import auth, colony, fleet, health, missions
from .services.policy import RuleViolation
from .startup import initialize_database


@asynccontextmanager
async def lifespan(app: FastAPI):
    initialize_database()
    try:
        yield
    finally:
        engine.dispose()


app = FastAPI(
    title="Mars Mission Control", version="4.0.0",
    description="Operator access, colony resources, fleet scheduling, and transactional mission operations.",
    lifespan=lifespan,
)


@app.middleware("http")
async def protect_private_responses(request: Request, call_next):
    response = await call_next(request)
    if request.url.path.startswith("/auth/") or "Authorization" in request.headers:
        response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(RuleViolation)
async def rule_violation(request: Request, exc: RuleViolation):
    return JSONResponse(status_code=409, content={"detail": str(exc)})


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError):
    # Avoid reflecting passwords or other submitted values in the response.
    errors = [{key: error[key] for key in ("loc", "msg", "type")} for error in exc.errors()]
    return JSONResponse(status_code=422, content={"detail": errors})


app.include_router(health.router)
app.include_router(auth.router)
app.include_router(missions.router)
app.include_router(colony.router)
app.include_router(fleet.router)
