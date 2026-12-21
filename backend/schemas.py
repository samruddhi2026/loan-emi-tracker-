
from pydantic import BaseModel, Field, ConfigDict


# Member schemas
class MemberCreate(BaseModel):
    name: str = Field(..., min_length=2)
    employee_id: str = Field(..., min_length=1)
    monthly_salary: float = Field(..., gt=0)


class MemberResponse(BaseModel):
    id: int
    name: str
    employee_id: str
    monthly_salary: float

    model_config = ConfigDict(from_attributes=True)


# Loan schemas
class LoanCreate(BaseModel):
    member_id: int = Field(..., gt=0)
    principal: float = Field(..., gt=0)
    tenure: int = Field(..., gt=0, le=600)


class LoanResponse(BaseModel):
    id: int
    member_id: int
    principal: float
    tenure: int
    interest_rate: float
    emi_amount: float
    outstanding_balance: float
    status: str

    model_config = ConfigDict(from_attributes=True)


# EMI schedule response
class EMIScheduleResponse(BaseModel):
    id: int
    emi_number: int
    due_date: str
    emi_amount: float
    principal_component: float
    interest_component: float
    outstanding_balance: float

    model_config = ConfigDict(from_attributes=True)
