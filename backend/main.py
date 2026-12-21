from contextlib import asynccontextmanager
import csv
import io

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session, joinedload

from database import Base, SessionLocal, engine, get_db
from emi_calculator import (
    ANNUAL_INTEREST_RATE,
    calculate_emi,
    calculate_foreclosure_quote,
    generate_emi_schedule,
)
from models import EMISchedule, Loan, Member
from schemas import (
    ForeclosureResponse,
    LoanCreate,
    LoanDetailResponse,
    LoanResponse,
    LoginRequest,
    MemberCreate,
    MemberOutstandingItem,
    MemberResponse,
)
from seed import seed_database


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(title="Loan EMI Tracker API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)


def _sanitize_csv_cell(value: str) -> str:
    """Prevent Excel/Sheets formula injection when member names start with =, +, -, @."""
    if value and value[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + value
    return value


def _serialize_loan(loan: Loan) -> LoanResponse:
    return LoanResponse(
        id=loan.id,
        member_id=loan.member_id,
        member_name=loan.member.name,
        employee_id=loan.member.employee_id,
        principal=round(loan.principal),
        tenure=loan.tenure,
        interest_rate=loan.interest_rate,
        emi_amount=round(loan.emi_amount),
        outstanding_balance=round(loan.outstanding_balance),
        status=loan.status,
    )


def _build_member_outstanding_report(db: Session) -> list[MemberOutstandingItem]:
    members = db.query(Member).options(joinedload(Member.loans)).order_by(Member.id).all()
    report: list[MemberOutstandingItem] = []

    for member in members:
        active_loans = sum(1 for loan in member.loans if loan.status == "Active")
        total_outstanding = sum(
            loan.outstanding_balance for loan in member.loans if loan.status == "Active"
        )
        report.append(
            MemberOutstandingItem(
                member_id=member.id,
                employee_id=member.employee_id,
                member_name=member.name,
                active_loans=active_loans,
                total_loans=len(member.loans),
                total_outstanding=round(total_outstanding),
            )
        )

    return report


@app.get("/")
def home():
    return {"message": "Loan EMI Tracker API is running"}


# Auth (mock credentials for assignment scope)
@app.post("/login")
def login(payload: LoginRequest):
    if payload.username == "admin" and payload.password == "admin123":
        return {"message": "Login successful", "status": True, "username": "admin"}

    raise HTTPException(status_code=401, detail="Invalid username or password")


# Members
@app.post("/members", response_model=MemberResponse, status_code=201)
def create_member(member: MemberCreate, db: Session = Depends(get_db)):
    existing_member = (
        db.query(Member).filter(Member.employee_id == member.employee_id).first()
    )
    if existing_member:
        raise HTTPException(status_code=400, detail="Employee ID already exists")

    new_member = Member(
        name=member.name,
        employee_id=member.employee_id,
        monthly_salary=round(member.monthly_salary),
    )
    db.add(new_member)
    db.commit()
    db.refresh(new_member)
    return new_member


@app.get("/members", response_model=list[MemberResponse])
def get_members(db: Session = Depends(get_db)):
    return db.query(Member).order_by(Member.id).all()


@app.get("/members/{member_id}", response_model=MemberResponse)
def get_member(member_id: int, db: Session = Depends(get_db)):
    member = db.query(Member).filter(Member.id == member_id).first()
    if not member:
        raise HTTPException(status_code=404, detail="Member not found")
    return member


# Loans
@app.post("/loans", response_model=LoanResponse, status_code=201)
def create_loan(loan: LoanCreate, db: Session = Depends(get_db)):
    member = db.query(Member).filter(Member.id == loan.member_id).first()
    if not member:
        raise HTTPException(status_code=404, detail="Member not found")

    principal = round(loan.principal)
    emi_amount = calculate_emi(principal, loan.tenure)

    new_loan = Loan(
        member_id=loan.member_id,
        principal=principal,
        tenure=loan.tenure,
        interest_rate=ANNUAL_INTEREST_RATE,
        emi_amount=emi_amount,
        outstanding_balance=principal,
        status="Active",
    )
    db.add(new_loan)
    db.flush()

    schedule_data = generate_emi_schedule(principal, loan.tenure, emi_amount)
    for item in schedule_data:
        db.add(
            EMISchedule(
                loan_id=new_loan.id,
                emi_number=item["emi_number"],
                due_date=item["due_date"],
                emi_amount=item["emi_amount"],
                principal_component=item["principal_component"],
                interest_component=item["interest_component"],
                outstanding_balance=item["outstanding_balance"],
            )
        )

    db.commit()
    db.refresh(new_loan)
    new_loan.member = member
    return _serialize_loan(new_loan)


@app.get("/loans", response_model=list[LoanResponse])
def get_loans(db: Session = Depends(get_db)):
    loans = (
        db.query(Loan).options(joinedload(Loan.member)).order_by(Loan.id.desc()).all()
    )
    return [_serialize_loan(loan) for loan in loans]


@app.get("/loans/{loan_id}", response_model=LoanDetailResponse)
def get_loan_details(loan_id: int, db: Session = Depends(get_db)):
    loan = (
        db.query(Loan)
        .options(joinedload(Loan.member), joinedload(Loan.schedules))
        .filter(Loan.id == loan_id)
        .first()
    )
    if not loan:
        raise HTTPException(status_code=404, detail="Loan not found")

    quote = calculate_foreclosure_quote(
        loan.outstanding_balance if loan.status == "Active" else 0
    )

    return LoanDetailResponse(
        id=loan.id,
        member_id=loan.member_id,
        member_name=loan.member.name,
        employee_id=loan.member.employee_id,
        principal=round(loan.principal),
        tenure=loan.tenure,
        interest_rate=loan.interest_rate,
        emi_amount=round(loan.emi_amount),
        outstanding_balance=round(loan.outstanding_balance),
        status=loan.status,
        foreclosure_interest=quote["current_month_interest"],
        foreclosure_settlement=quote["total_settlement"],
        schedule=loan.schedules,
    )


# Bonus: Early foreclosure (outstanding principal + current month's interest only)
@app.post("/loans/{loan_id}/foreclose", response_model=ForeclosureResponse)
def foreclose_loan(loan_id: int, db: Session = Depends(get_db)):
    loan = db.query(Loan).filter(Loan.id == loan_id).first()
    if not loan:
        raise HTTPException(status_code=404, detail="Loan not found")
    if loan.status == "Closed":
        raise HTTPException(status_code=400, detail="Loan is already closed")

    quote = calculate_foreclosure_quote(loan.outstanding_balance)
    loan.outstanding_balance = 0
    loan.status = "Closed"
    db.commit()

    return ForeclosureResponse(
        loan_id=loan.id,
        outstanding_principal_before=quote["outstanding_principal"],
        current_month_interest=quote["current_month_interest"],
        total_settlement_amount=quote["total_settlement"],
        status=loan.status,
    )


# Reports
@app.get("/reports/member-outstanding", response_model=list[MemberOutstandingItem])
def member_outstanding_report(db: Session = Depends(get_db)):
    return _build_member_outstanding_report(db)


@app.get("/reports/export-csv")
def export_report_csv(db: Session = Depends(get_db)):
    report = _build_member_outstanding_report(db)

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "Member ID",
            "Employee ID",
            "Member Name",
            "Active Loans",
            "Total Loans",
            "Total Outstanding (INR)",
        ]
    )

    for row in report:
        writer.writerow(
            [
                row.member_id,
                _sanitize_csv_cell(row.employee_id),
                _sanitize_csv_cell(row.member_name),
                row.active_loans,
                row.total_loans,
                round(row.total_outstanding),
            ]
        )

    output.seek(0)

    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={
            "Content-Disposition": "attachment; filename=member_outstanding.csv"
        },
    )
