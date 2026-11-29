from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, SecretStr, StringConstraints, model_validator


MissionStatus = Literal["planned", "active", "completed", "cancelled"]
MissionType = Literal["exploration", "mining", "delivery"]
AssetKind = Literal["rover", "drone", "rig", "hauler"]
AssetStatus = Literal["ready", "maintenance"]

RecordId = Annotated[int, Field(gt=0, strict=True)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Description = Annotated[str, Field(max_length=1000)]
EnergyCost = Annotated[int, Field(ge=1, le=1000, strict=True)]
Reward = Annotated[int, Field(ge=0, le=10000, strict=True)]
Username = Annotated[str, StringConstraints(
    strip_whitespace=True, to_lower=True, pattern=r"^[A-Za-z0-9][A-Za-z0-9_-]{2,31}$",
)]
Password = Annotated[SecretStr, Field(min_length=10, max_length=128)]
CurrentPassword = Annotated[SecretStr, Field(min_length=1, max_length=128)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class PatchInput(Input):
    @model_validator(mode="after")
    def require_non_null_changes(self):
        changes = self.model_dump(exclude_unset=True)
        if not changes or any(value is None for value in changes.values()):
            raise ValueError("Provide at least one field. Fields cannot be null.")
        return self


class MissionWrite(Input):
    title: Name
    description: Description = ""
    mission_type: MissionType
    energy_cost: EnergyCost
    reward_credits: Reward
    asset_ids: list[RecordId] = Field(default_factory=list)


class MissionCreate(MissionWrite):
    colony_id: RecordId | None = None


class MissionPatch(PatchInput):
    title: Name | None = None
    description: Description | None = None
    mission_type: MissionType | None = None
    energy_cost: EnergyCost | None = None
    reward_credits: Reward | None = None
    asset_ids: list[RecordId] | None = None


class MissionRead(MissionWrite):
    model_config = ConfigDict(from_attributes=True)

    id: int
    colony_id: int
    status: MissionStatus
    created_at: datetime


class ColonyWrite(Input):
    name: Name
    region: Name


class ColonyPatch(PatchInput):
    name: Name | None = None
    region: Name | None = None


class ColonyRead(ColonyWrite):
    model_config = ConfigDict(from_attributes=True)

    id: int
    energy: int
    credits: int


class RechargeRequest(Input):
    amount: EnergyCost


class AssetWrite(Input):
    name: Name
    description: Description = ""
    kind: AssetKind
    status: AssetStatus


class AssetCreate(AssetWrite):
    colony_id: RecordId


class AssetPatch(PatchInput):
    name: Name | None = None
    description: Description | None = None
    kind: AssetKind | None = None
    status: AssetStatus | None = None


class AssetRead(AssetCreate):
    model_config = ConfigDict(from_attributes=True)

    id: int
    deployed: bool


class Signup(Input):
    username: Username
    password: Password


class Login(Input):
    username: Username
    password: CurrentPassword


class OperatorRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    created_at: datetime


class UsernameChange(Input):
    username: Username


class PasswordCheck(Input):
    current_password: CurrentPassword


class PasswordChange(PasswordCheck):
    new_password: Password


class AuthSession(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
    user: OperatorRead
