from sqlalchemy import Column, Date, Float, ForeignKey, Integer, String
from sqlalchemy.orm import relationship

from database import Base


class Member(Base):
    __tablename__ = "members"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True, nullable=False)
    employee_id = Column(String, unique=True, index=True, nullable=False)
    monthly_salary = Column(Float, nullable=False)

    loans = relationship(
        "Loan",
        back_populates="member",
        cascade="all, delete-orphan",
    )


class Loan(Base):
    __tablename__ = "loans"

    id = Column(Integer, primary_key=True, index=True)
    member_id = Column(Integer, ForeignKey("members.id"), nullable=False)
    principal = Column(Float, nullable=False)
    tenure = Column(Integer, nullable=False)
    interest_rate = Column(Float, default=8.0, nullable=False)
    emi_amount = Column(Float, nullable=False)
    outstanding_balance = Column(Float, nullable=False)
    status = Column(String, default="Active", nullable=False)

    member = relationship("Member", back_populates="loans")
    schedules = relationship(
        "EMISchedule",
        back_populates="loan",
        order_by="EMISchedule.emi_number",
        cascade="all, delete-orphan",
    )


class EMISchedule(Base):
    __tablename__ = "emi_schedules"

    id = Column(Integer, primary_key=True, index=True)
    loan_id = Column(Integer, ForeignKey("loans.id"), nullable=False)
    emi_number = Column(Integer, nullable=False)
    due_date = Column(Date, nullable=False)
    emi_amount = Column(Float, nullable=False)
    principal_component = Column(Float, nullable=False)
    interest_component = Column(Float, nullable=False)
    outstanding_balance = Column(Float, nullable=False)

    loan = relationship("Loan", back_populates="schedules")
