from fastapi import APIRouter, Depends, Response
from sqlalchemy import select

from ..database import DB, ID
from ..models import Colony
from ..schemas import ColonyPatch, ColonyRead, ColonyWrite, RechargeRequest
from ..security import current_operator
from ..services import colony_service as service


router = APIRouter(tags=["Colonies"])
network = APIRouter(prefix="/colonies", dependencies=[Depends(current_operator)])


@router.get("/colony", response_model=ColonyRead)
def public_colony(db: DB):
    """Public snapshot of the first registered colony."""
    return service.find_colony(db)


@router.post("/colony/recharge", response_model=ColonyRead, dependencies=[Depends(current_operator)])
def recharge_primary_colony(payload: RechargeRequest, db: DB):
    return service.recharge_colony(db, payload.amount)


@network.get("", response_model=list[ColonyRead])
def list_colonies(db: DB):
    return db.scalars(select(Colony).order_by(Colony.id)).all()


@network.get("/{colony_id}", response_model=ColonyRead)
def get_colony(colony_id: ID, db: DB):
    return service.find_colony(db, colony_id)


@network.post("", response_model=ColonyRead, status_code=201)
def create_colony(payload: ColonyWrite, db: DB):
    return service.create_colony(db, payload)


@network.put("/{colony_id}", response_model=ColonyRead)
def replace_colony(colony_id: ID, payload: ColonyWrite, db: DB):
    return service.update_colony(db, colony_id, payload)


@network.patch("/{colony_id}", response_model=ColonyRead)
def patch_colony(colony_id: ID, payload: ColonyPatch, db: DB):
    return service.update_colony(db, colony_id, payload)


@network.delete("/{colony_id}", status_code=204)
def delete_colony(colony_id: ID, db: DB):
    service.delete_colony(db, colony_id)
    return Response(status_code=204)


@network.post("/{colony_id}/recharge", response_model=ColonyRead)
def recharge_colony(colony_id: ID, payload: RechargeRequest, db: DB):
    return service.recharge_colony(db, payload.amount, colony_id)


router.include_router(network)
