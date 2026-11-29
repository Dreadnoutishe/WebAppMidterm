from fastapi import HTTPException
from sqlalchemy import select

from ..models import Colony, ColonyResources, FleetAsset, Mission
from .policy import RuleViolation, recharge


def find_colony(db, colony_id=None, lock=False):
    query = select(Colony)
    if colony_id is None:
        query = query.order_by(Colony.id).limit(1)
    else:
        query = query.where(Colony.id == colony_id)
    if lock:
        query = query.with_for_update()
    colony = db.scalar(query)
    if colony is None:
        raise HTTPException(404, "Colony not found.")
    return colony


def create_colony(db, payload):
    with db.begin():
        colony = Colony(**payload.model_dump(), resources=ColonyResources())
        db.add(colony)
        db.flush()
    return colony


def update_colony(db, colony_id, payload):
    with db.begin():
        colony = find_colony(db, colony_id, lock=True)
        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(colony, field, value)
    return colony


def delete_colony(db, colony_id):
    with db.begin():
        colony = find_colony(db, colony_id, lock=True)
        missions = select(Mission.id).where(Mission.colony_id == colony.id).exists()
        fleet = select(FleetAsset.id).where(FleetAsset.colony_id == colony.id).exists()
        if db.scalar(select(missions | fleet)):
            raise RuleViolation("Remove the colony's mission plans and fleet assets before closing it.")
        db.delete(colony)


def recharge_colony(db, amount, colony_id=None):
    with db.begin():
        colony = find_colony(db, colony_id, lock=True)
        colony.resources.energy = recharge(colony.energy, amount)
    return colony
