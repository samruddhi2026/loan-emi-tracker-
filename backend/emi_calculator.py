import calendar
from datetime import date

ANNUAL_INTEREST_RATE = 8.0


def get_monthly_rate(annual_rate: float = ANNUAL_INTEREST_RATE) -> float:
    """Convert annual percentage rate (e.g. 8.0) to monthly decimal rate."""
    return annual_rate / (12 * 100)


def calculate_emi(
    principal: float,
    tenure: int,
    annual_rate: float = ANNUAL_INTEREST_RATE,
) -> int:
    """
    Calculate fixed monthly instalment using the reducing-balance formula:
        EMI = P * r * (1 + r)^n / ((1 + r)^n - 1)
    Returns the EMI rounded to the nearest whole rupee.
    """
    if principal <= 0 or tenure <= 0:
        raise ValueError("Principal and tenure must be greater than zero")

    rounded_principal = round(principal)
    monthly_rate = get_monthly_rate(annual_rate)

    if monthly_rate == 0:
        return round(rounded_principal / tenure)

    growth_factor = (1 + monthly_rate) ** tenure
    emi = rounded_principal * monthly_rate * growth_factor / (growth_factor - 1)
    return round(emi)


def add_months(current_date: date, months: int) -> date:
    """Add calendar months without day-of-month drift (e.g. Jan 31 -> Feb 28 -> Mar 31)."""
    month = current_date.month - 1 + months
    year = current_date.year + month // 12
    month = month % 12 + 1
    day = min(current_date.day, calendar.monthrange(year, month)[1])
    return date(year, month, day)


def generate_emi_schedule(
    principal: float,
    tenure: int,
    emi_amount: int | None = None,
    start_date: date | None = None,
    annual_rate: float = ANNUAL_INTEREST_RATE,
) -> list[dict]:
    """
    Generate the month-by-month reducing-balance repayment schedule in whole rupees.
    The final instalment clears the exact remaining balance to zero so rounding drift
    never leaves hanging rupees, and early-zero edge cases never overpay principal.
    """
    if principal <= 0 or tenure <= 0:
        raise ValueError("Principal and tenure must be greater than zero")

    monthly_rate = get_monthly_rate(annual_rate)
    outstanding = round(principal)

    if emi_amount is None:
        emi_amount = calculate_emi(outstanding, tenure, annual_rate)

    if start_date is None:
        start_date = date.today()

    schedule: list[dict] = []

    for month in range(1, tenure + 1):
        if outstanding <= 0:
            interest = 0
            principal_component = 0
            emi = 0
        else:
            interest = round(outstanding * monthly_rate)

            if month == tenure:
                # Settle exact remaining principal so the loan closes cleanly at 0.
                principal_component = outstanding
                emi = principal_component + interest
            else:
                emi = emi_amount
                principal_component = emi - interest

                if principal_component < 0:
                    principal_component = 0
                if principal_component > outstanding:
                    principal_component = outstanding
                    emi = principal_component + interest

        outstanding -= principal_component

        schedule.append(
            {
                "emi_number": month,
                "due_date": add_months(start_date, month),
                "emi_amount": emi,
                "principal_component": principal_component,
                "interest_component": interest,
                "outstanding_balance": outstanding,
            }
        )

    return schedule


def calculate_foreclosure_quote(
    outstanding_balance: float,
    annual_rate: float = ANNUAL_INTEREST_RATE,
) -> dict[str, int]:
    """
    Foreclosure settlement = remaining outstanding principal + current month's interest.
    All future months' interest is waived.
    """
    outstanding = max(round(outstanding_balance), 0)
    if outstanding == 0:
        return {
            "outstanding_principal": 0,
            "current_month_interest": 0,
            "total_settlement": 0,
        }

    monthly_interest = round(outstanding * get_monthly_rate(annual_rate))
    return {
        "outstanding_principal": outstanding,
        "current_month_interest": monthly_interest,
        "total_settlement": outstanding + monthly_interest,
    }
