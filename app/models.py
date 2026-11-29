from datetime import datetime

from sqlalchemy import (
    CheckConstraint, Column, DateTime, ForeignKey, Integer, String, Table, Text, func, select,
)
from sqlalchemy.orm import Mapped, column_property, mapped_column, relationship

from .database import Base


mission_assets = Table(
    "mission_assets",
    Base.metadata,
    Column("mission_id", ForeignKey("missions.id", ondelete="CASCADE"), primary_key=True),
    Column("asset_id", ForeignKey("fleet_assets.id"), primary_key=True, index=True),
)


class Colony(Base):
    __tablename__ = "colony"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    region: Mapped[str] = mapped_column(String(100))
    resources: Mapped["ColonyResources"] = relationship(lazy="selectin", passive_deletes="all")

    @property
    def energy(self) -> int:
        return self.resources.energy

    @property
    def credits(self) -> int:
        return self.resources.credits


class ColonyResources(Base):
    __tablename__ = "colony_resources"
    __table_args__ = (
        CheckConstraint("energy BETWEEN 0 AND 1000"),
        CheckConstraint("credits >= 0"),
    )

    colony_id: Mapped[int] = mapped_column(ForeignKey("colony.id", ondelete="CASCADE"), primary_key=True)
    energy: Mapped[int] = mapped_column(Integer, default=0)
    credits: Mapped[int] = mapped_column(Integer, default=0)


class Mission(Base):
    __tablename__ = "missions"
    __table_args__ = (
        CheckConstraint("energy_cost BETWEEN 1 AND 1000"),
        CheckConstraint("reward_credits BETWEEN 0 AND 10000"),
        CheckConstraint("status IN ('planned','active','completed','cancelled')"),
        CheckConstraint("mission_type IN ('exploration','mining','delivery')"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    colony_id: Mapped[int] = mapped_column(ForeignKey("colony.id"), index=True)
    title: Mapped[str] = mapped_column(String(100))
    description: Mapped[str] = mapped_column(Text, default="")
    mission_type: Mapped[str] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(20), default="planned", index=True)
    energy_cost: Mapped[int] = mapped_column(Integer)
    reward_credits: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    assets: Mapped[list["FleetAsset"]] = relationship(secondary=mission_assets, lazy="selectin")

    @property
    def asset_ids(self) -> list[int]:
        return sorted(asset.id for asset in self.assets)


class FleetAsset(Base):
    __tablename__ = "fleet_assets"
    __table_args__ = (
        CheckConstraint("kind IN ('rover','drone','rig','hauler')"),
        CheckConstraint("status IN ('ready','maintenance')"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    colony_id: Mapped[int] = mapped_column(ForeignKey("colony.id"), index=True)
    name: Mapped[str] = mapped_column(String(100))
    kind: Mapped[str] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(20), default="ready")
    description: Mapped[str] = mapped_column(Text, default="")
    deployed: Mapped[bool] = column_property(
        select(1)
        .select_from(mission_assets.join(Mission.__table__))
        .where(mission_assets.c.asset_id == id, Mission.status == "active")
        .correlate_except(mission_assets, Mission.__table__)
        .exists()
    )


class Operator(Base):
    __tablename__ = "operators"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(32), unique=True)
    password_hash: Mapped[str | None] = mapped_column(String(255))
    token_version: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
