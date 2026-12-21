from sqlalchemy.orm import Session

from emi_calculator import (
    ANNUAL_INTEREST_RATE,
    calculate_emi,
    generate_emi_schedule,
)
from models import EMISchedule, Loan, Member


def _create_loan_with_schedule(
    db: Session,
    member_id: int,
    principal: int,
    tenure: int,
    status: str = "Active",
) -> Loan:
    emi_amount = calculate_emi(principal, tenure)
    outstanding = 0 if status == "Closed" else principal

    loan = Loan(
        member_id=member_id,
        principal=principal,
        tenure=tenure,
        interest_rate=ANNUAL_INTEREST_RATE,
        emi_amount=emi_amount,
        outstanding_balance=outstanding,
        status=status,
    )
    db.add(loan)
    db.flush()

    for row in generate_emi_schedule(principal, tenure, emi_amount):
        db.add(
            EMISchedule(
                loan_id=loan.id,
                emi_number=row["emi_number"],
                due_date=row["due_date"],
                emi_amount=row["emi_amount"],
                principal_component=row["principal_component"],
                interest_component=row["interest_component"],
                outstanding_balance=row["outstanding_balance"],
            )
        )

    return loan


def seed_database(db: Session) -> None:
    """Seed initial demo members and loans once when the database is empty."""
    if db.query(Member).first() is not None:
        return

    arjun = Member(name="Arjun Mehta", employee_id="EMP001", monthly_salary=75000)
    priya = Member(name="Priya Nair", employee_id="EMP002", monthly_salary=92000)
    rohan = Member(name="Rohan Kulkarni", employee_id="EMP003", monthly_salary=64000)

    db.add_all([arjun, priya, rohan])
    db.flush()

    _create_loan_with_schedule(db, arjun.id, principal=100000, tenure=12, status="Active")
    _create_loan_with_schedule(db, priya.id, principal=250000, tenure=24, status="Active")
    _create_loan_with_schedule(db, rohan.id, principal=50000, tenure=6, status="Closed")

    db.commit()
