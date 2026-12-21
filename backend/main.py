
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from datetime import date
import csv
import io

from database import Base, engine, get_db
from models import Member, Loan, EMISchedule
from schemas import (
    MemberCreate,
    MemberResponse,
    LoanCreate,
    LoanResponse,
    EMIScheduleResponse
)
from emi_calculator import (
    calculate_emi,
    generate_emi_schedule,
    ANNUAL_INTEREST_RATE
)


Base.metadata.create_all(bind=engine)

app = FastAPI(title="Loan EMI Tracker")


app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


@app.get("/")
def home():
    return {"message": "Loan EMI Tracker API is running"}


# Login

@app.post("/login")
def login(username: str, password: str):

    if username == "admin" and password == "admin123":
        return {
            "message": "Login successful",
            "status": True
        }

    raise HTTPException(
        status_code=401,
        detail="Invalid username or password"
    )


# Members

@app.post("/members", response_model=MemberResponse)
def create_member(
    member: MemberCreate,
    db: Session = Depends(get_db)
):

    existing_member = db.query(Member).filter(
        Member.employee_id == member.employee_id
    ).first()

    if existing_member:
        raise HTTPException(
            status_code=400,
            detail="Employee ID already exists"
        )

    new_member = Member(
        name=member.name,
        employee_id=member.employee_id,
        monthly_salary=member.monthly_salary
    )

    db.add(new_member)
    db.commit()
    db.refresh(new_member)

    return new_member


@app.get("/members", response_model=list[MemberResponse])
def get_members(db: Session = Depends(get_db)):

    return db.query(Member).all()


@app.get("/members/{member_id}", response_model=MemberResponse)
def get_member(member_id: int, db: Session = Depends(get_db)):

    member = db.query(Member).filter(
        Member.id == member_id
    ).first()

    if not member:
        raise HTTPException(
            status_code=404,
            detail="Member not found"
        )

    return member


# Loans

@app.post("/loans", response_model=LoanResponse)
def create_loan(
    loan: LoanCreate,
    db: Session = Depends(get_db)
):

    member = db.query(Member).filter(
        Member.id == loan.member_id
    ).first()

    if not member:
        raise HTTPException(
            status_code=404,
            detail="Member not found"
        )

    emi_amount = calculate_emi(
        loan.principal,
        loan.tenure
    )

    new_loan = Loan(
        member_id=loan.member_id,
        principal=loan.principal,
        tenure=loan.tenure,
        interest_rate=ANNUAL_INTEREST_RATE,
        emi_amount=emi_amount,
        outstanding_balance=loan.principal,
        status="Active"
    )

    db.add(new_loan)
    db.flush()

    schedule_data = generate_emi_schedule(
        loan.principal,
        loan.tenure,
        emi_amount
    )

    for item in schedule_data:

        schedule = EMISchedule(
            loan_id=new_loan.id,
            emi_number=item["emi_number"],
            due_date=item["due_date"],
            emi_amount=item["emi_amount"],
            principal_component=item["principal_component"],
            interest_component=item["interest_component"],
            outstanding_balance=item["outstanding_balance"]
        )

        db.add(schedule)

    db.commit()
    db.refresh(new_loan)

    return new_loan


@app.get("/loans", response_model=list[LoanResponse])
def get_loans(db: Session = Depends(get_db)):

    return db.query(Loan).all()


@app.get("/loans/{loan_id}")
def get_loan_details(
    loan_id: int,
    db: Session = Depends(get_db)
):

    loan = db.query(Loan).filter(
        Loan.id == loan_id
    ).first()

    if not loan:
        raise HTTPException(
            status_code=404,
            detail="Loan not found"
        )

    return {
        "id": loan.id,
        "member_id": loan.member_id,
        "principal": loan.principal,
        "tenure": loan.tenure,
        "interest_rate": loan.interest_rate,
        "emi_amount": loan.emi_amount,
        "outstanding_balance": loan.outstanding_balance,
        "status": loan.status,
        "schedule": loan.schedules
    }


# Member-wise outstanding report

@app.get("/reports/member-outstanding")
def member_outstanding_report(
    db: Session = Depends(get_db)
):

    members = db.query(Member).all()

    report = []

    for member in members:

        loans = db.query(Loan).filter(
            Loan.member_id == member.id
        ).all()

        total_outstanding = sum(
            loan.outstanding_balance for loan in loans
        )

        report.append({
            "member_id": member.id,
            "member_name": member.name,
            "total_outstanding": round(total_outstanding)
        })

    return report


# Export report to CSV

@app.get("/reports/export-csv")
def export_report_csv(db: Session = Depends(get_db)):

    members = db.query(Member).all()

    output = io.StringIO()

    writer = csv.writer(output)

    writer.writerow([
        "Member ID",
        "Member Name",
        "Total Outstanding"
    ])

    for member in members:

        loans = db.query(Loan).filter(
            Loan.member_id == member.id
        ).all()

        total_outstanding = sum(
            loan.outstanding_balance for loan in loans
        )

        writer.writerow([
            member.id,
            member.name,
            round(total_outstanding)
        ])

    output.seek(0)

    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={
            "Content-Disposition":
            "attachment; filename=member_outstanding.csv"
        }
    )
