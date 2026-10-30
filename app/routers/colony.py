from typing import Annotated
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database import get_db
from ..schemas import ColonyRead, RechargeRequest
from ..services.mission_service import find_colony, recharge_colony

router = APIRouter(prefix="/colony", tags=["Colony"])
DB = Annotated[Session, Depends(get_db)]

@router.get("", response_model=ColonyRead)
def get_colony(db: DB):
    return find_colony(db)

@router.post("/recharge", response_model=ColonyRead)
def add_solar_energy(payload: RechargeRequest, db: DB):
    """Simulate collected solar energy; maximum stored energy is 1000."""
    return recharge_colony(db, payload.amount)
