from datetime import datetime
from sqlalchemy import CheckConstraint, DateTime, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column
from .database import Base

class Mission(Base):
    __tablename__ = "missions"
    __table_args__ = (
        CheckConstraint("energy_cost BETWEEN 1 AND 1000"),
        CheckConstraint("reward_credits BETWEEN 0 AND 10000"),
        CheckConstraint("status IN ('planned','active','completed','cancelled')"),
        CheckConstraint("mission_type IN ('exploration','mining','delivery')"),
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(100))
    description: Mapped[str] = mapped_column(Text, default="")
    mission_type: Mapped[str] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(20), default="planned", index=True)
    energy_cost: Mapped[int] = mapped_column(Integer)
    reward_credits: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

class Colony(Base):
    __tablename__ = "colony"
    __table_args__ = (
        CheckConstraint("id = 1"),
        CheckConstraint("energy BETWEEN 0 AND 1000"),
        CheckConstraint("credits >= 0"),
    )
    id: Mapped[int] = mapped_column(primary_key=True, default=1)
    name: Mapped[str] = mapped_column(String(100), default="Ares Outpost")
    energy: Mapped[int] = mapped_column(Integer, default=100)
    credits: Mapped[int] = mapped_column(Integer, default=0)
