from datetime import date

from pydantic import BaseModel, ConfigDict, Field, field_validator


# Auth schemas
class LoginRequest(BaseModel):
    username: str = Field(..., min_length=1)
    password: str = Field(..., min_length=1)


# Member schemas
class MemberCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    employee_id: str = Field(..., min_length=1, max_length=50)
    monthly_salary: float = Field(..., gt=0, le=100_000_000, allow_inf_nan=False)

    @field_validator("name", "employee_id")
    @classmethod
    def strip_and_validate(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty or whitespace only")
        return cleaned

    @field_validator("name")
    @classmethod
    def min_name_length(cls, value: str) -> str:
        if len(value) < 2:
            raise ValueError("Name must be at least 2 characters long")
        return value


class MemberResponse(BaseModel):
    id: int
    name: str
    employee_id: str
    monthly_salary: float

    model_config = ConfigDict(from_attributes=True)


# Loan schemas
class LoanCreate(BaseModel):
    member_id: int = Field(..., gt=0)
    principal: float = Field(..., ge=1000, le=100_000_000, allow_inf_nan=False)
    tenure: int = Field(..., gt=0, le=360)


class EMIScheduleResponse(BaseModel):
    id: int
    emi_number: int
    due_date: date
    emi_amount: float
    principal_component: float
    interest_component: float
    outstanding_balance: float

    model_config = ConfigDict(from_attributes=True)


class LoanResponse(BaseModel):
    id: int
    member_id: int
    member_name: str
    employee_id: str
    principal: float
    tenure: int
    interest_rate: float
    emi_amount: float
    outstanding_balance: float
    status: str

    model_config = ConfigDict(from_attributes=True)


class LoanDetailResponse(LoanResponse):
    foreclosure_interest: float
    foreclosure_settlement: float
    schedule: list[EMIScheduleResponse]


class ForeclosureResponse(BaseModel):
    loan_id: int
    outstanding_principal_before: float
    current_month_interest: float
    total_settlement_amount: float
    status: str


class MemberOutstandingItem(BaseModel):
    member_id: int
    employee_id: str
    member_name: str
    active_loans: int
    total_loans: int
    total_outstanding: float
