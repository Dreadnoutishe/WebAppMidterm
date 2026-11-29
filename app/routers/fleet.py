from fastapi import APIRouter, Depends, Response
from sqlalchemy import select

from ..database import DB, ID
from ..models import FleetAsset
from ..schemas import AssetCreate, AssetPatch, AssetRead, AssetWrite
from ..security import current_operator
from ..services import fleet_service as service


router = APIRouter(prefix="/fleet", tags=["Fleet"], dependencies=[Depends(current_operator)])


@router.get("", response_model=list[AssetRead])
def list_fleet(db: DB):
    return db.scalars(select(FleetAsset).order_by(FleetAsset.id)).all()


@router.get("/{asset_id}", response_model=AssetRead)
def get_asset(asset_id: ID, db: DB):
    return service.find_asset(db, asset_id)


@router.post("", response_model=AssetRead, status_code=201)
def create_asset(payload: AssetCreate, db: DB):
    return service.create_asset(db, payload)


@router.put("/{asset_id}", response_model=AssetRead)
def update_asset(asset_id: ID, payload: AssetWrite, db: DB):
    return service.update_asset(db, asset_id, payload)


@router.patch("/{asset_id}", response_model=AssetRead)
def patch_asset(asset_id: ID, payload: AssetPatch, db: DB):
    return service.update_asset(db, asset_id, payload, partial=True)


@router.delete("/{asset_id}", status_code=204)
def delete_asset(asset_id: ID, db: DB):
    service.delete_asset(db, asset_id)
    return Response(status_code=204)
