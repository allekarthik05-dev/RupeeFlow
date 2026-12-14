
import uuid
from datetime import datetime, timezone

from sqlalchemy import (
    Column,
    String,
    Numeric,
    DateTime,
    Date,
    ForeignKey,
    UniqueConstraint,
)

from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(
        String(36),
        primary_key=True,
        default=lambda: str(uuid.uuid4())
    )

    full_name = Column(String(100), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc)
    )


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(
        String(36),
        primary_key=True,
        default=lambda: str(uuid.uuid4())
    )

    user_id = Column(
        String(36),
        ForeignKey("users.id"),
        nullable=False,
        index=True
    )

    type = Column(String(10), nullable=False)
    amount = Column(Numeric(12, 2), nullable=False)
    category = Column(String(100), nullable=False)
    description = Column(String(200), default="")
    date = Column(Date, nullable=False)

    created_at = Column(
    "createdAt",
    DateTime(timezone=True),
    default=lambda: datetime.now(timezone.utc)
)

class MonthlyBudget(Base):
    __tablename__ = "monthly_budgets"

    id = Column(
        String(36),
        primary_key=True,
        default=lambda: str(uuid.uuid4())
    )

    user_id = Column(
        String(36),
        ForeignKey("users.id"),
        nullable=False,
        index=True
    )

    month_key = Column(String(7), nullable=False)

    total_amount = Column(
        Numeric(12, 2),
        nullable=False,
        default=0
    )

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc)
    )

    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc)
    )

    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "month_key",
            name="uq_monthly_budget_user_month"
        ),
    )


class CategoryBudget(Base):
    __tablename__ = "category_budgets"

    id = Column(
        String(36),
        primary_key=True,
        default=lambda: str(uuid.uuid4())
    )

    monthly_budget_id = Column(
        String(36),
        ForeignKey("monthly_budgets.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    category = Column(String(100), nullable=False)

    amount = Column(
        Numeric(12, 2),
        nullable=False
    )

    __table_args__ = (
        UniqueConstraint(
            "monthly_budget_id",
            "category",
            name="uq_category_budget_month_category"
        ),
    )
