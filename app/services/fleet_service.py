from fastapi import HTTPException
from sqlalchemy import select

from ..models import FleetAsset, mission_assets
from .colony_service import find_colony
from .policy import RuleViolation


def find_asset(db, asset_id):
    asset = db.get(FleetAsset, asset_id)
    if asset is None:
        raise HTTPException(404, "Fleet asset not found.")
    return asset


def lock_asset(db, asset_id):
    colony_id = db.scalar(select(FleetAsset.colony_id).where(FleetAsset.id == asset_id))
    if colony_id is None:
        raise HTTPException(404, "Fleet asset not found.")
    find_colony(db, colony_id, lock=True)
    return find_asset(db, asset_id)


def create_asset(db, payload):
    with db.begin():
        find_colony(db, payload.colony_id, lock=True)
        asset = FleetAsset(**payload.model_dump())
        db.add(asset)
        db.flush()
    return asset


def update_asset(db, asset_id, payload, *, partial=False):
    with db.begin():
        asset = lock_asset(db, asset_id)
        changes = payload.model_dump(exclude_unset=partial)
        if changes.get("status") == "maintenance" and asset.deployed:
            raise RuleViolation("Complete the active mission before sending this asset to maintenance.")
        for field, value in changes.items():
            setattr(asset, field, value)
    return asset


def delete_asset(db, asset_id):
    with db.begin():
        asset = lock_asset(db, asset_id)
        assigned = select(mission_assets.c.asset_id).where(mission_assets.c.asset_id == asset.id).exists()
        if db.scalar(select(assigned)):
            raise RuleViolation("This asset is linked to a mission. Remove planned assignments first. Closed missions retain their fleet history.")
        db.delete(asset)
