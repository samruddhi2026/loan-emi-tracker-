
from datetime import date
import calendar


ANNUAL_INTEREST_RATE = 8.0


def calculate_emi(principal, tenure):
    monthly_rate = ANNUAL_INTEREST_RATE / (12 * 100)

    if tenure <= 0 or principal <= 0:
        raise ValueError("Principal and tenure must be greater than zero")

    if monthly_rate == 0:
        return round(principal / tenure)

    emi = (
        principal
        * monthly_rate
        * (1 + monthly_rate) ** tenure
        / ((1 + monthly_rate) ** tenure - 1)
    )

    return round(emi)


def add_months(current_date, months):
    month = current_date.month - 1 + months
    year = current_date.year + month // 12
    month = month % 12 + 1

    day = min(
        current_date.day,
        calendar.monthrange(year, month)[1]
    )

    return date(year, month, day)


def generate_emi_schedule(principal, tenure, emi_amount):
    monthly_rate = ANNUAL_INTEREST_RATE / (12 * 100)

    outstanding = round(principal)
    schedule = []

    start_date = date.today()

    for month in range(1, tenure + 1):

        interest = round(outstanding * monthly_rate)

        if month == tenure:
            principal_component = outstanding
            emi = principal_component + interest
        else:
            emi = emi_amount
            principal_component = emi - interest

        outstanding -= principal_component

        if outstanding < 0:
            outstanding = 0

        schedule.append({
            "emi_number": month,
            "due_date": add_months(start_date, month),
            "emi_amount": emi,
            "principal_component": principal_component,
            "interest_component": interest,
            "outstanding_balance": outstanding
        })

    return schedule
