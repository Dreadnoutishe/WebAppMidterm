from fastapi import HTTPException
from sqlalchemy import select
from ..models import Colony, Mission
from .policy import require_planned, transition, recharge

def find_mission(db, mission_id, lock=False):
    query = select(Mission).where(Mission.id == mission_id)
    if lock:
        query = query.with_for_update()
    mission = db.scalar(query)
    if mission is None:
        raise HTTPException(404, "Mission not found.")
    return mission

def find_colony(db, lock=False):
    query = select(Colony).where(Colony.id == 1)
    if lock:
        query = query.with_for_update()
    colony = db.scalar(query)
    if colony is None:
        raise HTTPException(503, "Colony is not initialized.")
    return colony

def create_mission(db, payload):
    with db.begin():
        mission = Mission(**payload.model_dump())
        db.add(mission)
        db.flush()
    return mission

def update_mission(db, mission_id, payload):
    with db.begin():
        mission = find_mission(db, mission_id, lock=True)
        require_planned(mission.status)
        for key, value in payload.model_dump().items():
            setattr(mission, key, value)
    return mission

def delete_mission(db, mission_id):
    with db.begin():
        mission = find_mission(db, mission_id, lock=True)
        require_planned(mission.status)
        db.delete(mission)

def act_on_mission(db, mission_id, action):
    # Lock colony FIRST consistently, then mission. Concurrent launches cannot
    # spend the same energy; concurrent completions cannot pay a reward twice.
    # The transaction commits both rows together, or rolls both back on error.
    with db.begin():
        colony = find_colony(db, lock=True)
        mission = find_mission(db, mission_id, lock=True)
        mission.status, colony.energy, colony.credits = transition(
            mission.status, action, colony.energy, colony.credits,
            mission.energy_cost, mission.reward_credits,
        )
    return mission

def recharge_colony(db, amount):
    with db.begin():
        colony = find_colony(db, lock=True)
        colony.energy = recharge(colony.energy, amount)
    return colony
