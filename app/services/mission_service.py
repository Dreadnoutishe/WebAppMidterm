from fastapi import HTTPException
from sqlalchemy import select

from ..models import FleetAsset, Mission
from .colony_service import find_colony
from .policy import RuleViolation, require_planned, transition


def find_mission(db, mission_id, lock=False):
    query = select(Mission).where(Mission.id == mission_id)
    if lock:
        query = query.with_for_update()
    mission = db.scalar(query)
    if mission is None:
        raise HTTPException(404, "Mission not found.")
    return mission


def lock_mission(db, mission_id):
    # All resource and fleet changes at an outpost lock its colony row first.
    colony_id = db.scalar(select(Mission.colony_id).where(Mission.id == mission_id))
    if colony_id is None:
        raise HTTPException(404, "Mission not found.")
    colony = find_colony(db, colony_id, lock=True)
    return colony, find_mission(db, mission_id, lock=True)


def assigned_assets(db, colony_id, asset_ids):
    if len(asset_ids) != len(set(asset_ids)):
        raise RuleViolation("Assign each fleet asset only once.")
    if not asset_ids:
        return []
    assets = db.scalars(select(FleetAsset).where(
        FleetAsset.colony_id == colony_id, FleetAsset.id.in_(asset_ids),
    )).all()
    if len(assets) != len(asset_ids):
        raise RuleViolation("All assigned fleet assets must belong to the mission's colony.")
    return assets


def create_mission(db, payload):
    with db.begin():
        colony = find_colony(db, payload.colony_id, lock=True)
        mission = Mission(colony_id=colony.id, **payload.model_dump(exclude={"colony_id", "asset_ids"}))
        mission.assets = assigned_assets(db, colony.id, payload.asset_ids)
        db.add(mission)
        db.flush()
    return mission


def update_mission(db, mission_id, payload, *, partial=False):
    with db.begin():
        colony, mission = lock_mission(db, mission_id)
        require_planned(mission.status)
        changes = payload.model_dump(exclude_unset=partial)
        if "asset_ids" in changes:
            mission.assets = assigned_assets(db, colony.id, changes.pop("asset_ids"))
        for field, value in changes.items():
            setattr(mission, field, value)
    return mission


def delete_mission(db, mission_id):
    with db.begin():
        _, mission = lock_mission(db, mission_id)
        require_planned(mission.status)
        db.delete(mission)


def act_on_mission(db, mission_id, action):
    with db.begin():
        colony, mission = lock_mission(db, mission_id)
        resources = colony.resources
        status, energy, credits = transition(
            mission.status, action, resources.energy, resources.credits,
            mission.energy_cost, mission.reward_credits,
        )
        if action == "launch":
            for asset in mission.assets:
                if asset.status != "ready":
                    raise RuleViolation(f"{asset.name} is in maintenance. Update its status or revise the mission plan.")
                if asset.deployed:
                    raise RuleViolation(f"{asset.name} is already deployed on another mission.")
        mission.status, resources.energy, resources.credits = status, energy, credits
    return mission
