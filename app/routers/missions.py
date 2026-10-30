from typing import Annotated
from fastapi import APIRouter, Depends, Path, Response
from sqlalchemy import select
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Mission
from ..schemas import MissionRead, MissionWrite, MissionStatus
from ..services import mission_service as service

router = APIRouter(prefix="/missions", tags=["Missions"])
DB = Annotated[Session, Depends(get_db)]
ID = Annotated[int, Path(gt=0)]

@router.get("", response_model=list[MissionRead])
def list_missions(db: DB, status: MissionStatus | None = None):
    query = select(Mission).order_by(Mission.id.desc())
    if status:
        query = query.where(Mission.status == status)
    return db.scalars(query).all()

@router.get("/{mission_id}", response_model=MissionRead)
def get_mission(mission_id: ID, db: DB):
    return service.find_mission(db, mission_id)

@router.post("", response_model=MissionRead, status_code=201)
def create_mission(payload: MissionWrite, db: DB):
    return service.create_mission(db, payload)

@router.put("/{mission_id}", response_model=MissionRead)
def update_mission(mission_id: ID, payload: MissionWrite, db: DB):
    return service.update_mission(db, mission_id, payload)

@router.delete("/{mission_id}", status_code=204)
def delete_mission(mission_id: ID, db: DB):
    service.delete_mission(db, mission_id)
    return Response(status_code=204)

@router.post("/{mission_id}/launch", response_model=MissionRead)
def launch_mission(mission_id: ID, db: DB):
    return service.act_on_mission(db, mission_id, "launch")

@router.post("/{mission_id}/complete", response_model=MissionRead)
def complete_mission(mission_id: ID, db: DB):
    return service.act_on_mission(db, mission_id, "complete")

@router.post("/{mission_id}/cancel", response_model=MissionRead)
def cancel_mission(mission_id: ID, db: DB):
    return service.act_on_mission(db, mission_id, "cancel")
