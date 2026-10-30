from datetime import datetime
from typing import Annotated, Literal
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

MissionStatus = Literal["planned", "active", "completed", "cancelled"]
MissionType = Literal["exploration", "mining", "delivery"]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]

class MissionWrite(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: Title
    description: str = Field(default="", max_length=1000)
    mission_type: MissionType
    energy_cost: int = Field(ge=1, le=1000, strict=True)
    reward_credits: int = Field(ge=0, le=10000, strict=True)

class MissionRead(MissionWrite):
    model_config = ConfigDict(from_attributes=True)
    id: int
    status: MissionStatus
    created_at: datetime

class ColonyRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    energy: int
    credits: int

class RechargeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    amount: int = Field(ge=1, le=1000, strict=True)
