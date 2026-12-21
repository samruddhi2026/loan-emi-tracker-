from datetime import date
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from emi_calculator import (
    add_months,
    calculate_emi,
    calculate_foreclosure_quote,
    generate_emi_schedule,
)


def test_standard_12_month_emi():
    # P=100000, r=8%/12, n=12 -> exact EMI is 8698.84 -> rounded 8699
    assert calculate_emi(100000, 12) == 8699


def test_12_month_schedule_balances_to_zero():
    principal = 100000
    tenure = 12
    emi = calculate_emi(principal, tenure)
    schedule = generate_emi_schedule(principal, tenure, emi, start_date=date(2026, 1, 15))

    assert len(schedule) == 12
    assert schedule[0]["interest_component"] == 667
    assert schedule[0]["principal_component"] == 8032
    assert schedule[0]["outstanding_balance"] == 91968

    # Reducing balance: interest must strictly decrease every month
    interests = [row["interest_component"] for row in schedule]
    assert interests == sorted(interests, reverse=True)
    assert interests[0] > interests[-1]

    # Sum of principal components must equal original principal exactly
    assert sum(row["principal_component"] for row in schedule) == principal
    # Every row satisfies emi = principal + interest
    for row in schedule:
        assert row["emi_amount"] == row["principal_component"] + row["interest_component"]
    # Final row clears loan exactly to zero
    assert schedule[-1]["outstanding_balance"] == 0
    assert schedule[-1]["emi_amount"] == 8697


def test_single_month_loan():
    schedule = generate_emi_schedule(100000, 1, start_date=date(2026, 3, 1))
    assert len(schedule) == 1
    assert schedule[0]["principal_component"] == 100000
    assert schedule[0]["interest_component"] == 667
    assert schedule[0]["emi_amount"] == 100667
    assert schedule[0]["outstanding_balance"] == 0


def test_zero_and_negative_inputs_raise():
    for principal, tenure in [(0, 12), (100000, 0), (-5000, 12), (100000, -3)]:
        with pytest.raises(ValueError):
            calculate_emi(principal, tenure)
        with pytest.raises(ValueError):
            generate_emi_schedule(principal, tenure)


def test_zero_interest_rate_fallback():
    assert calculate_emi(12000, 12, annual_rate=0) == 1000


def test_add_months_preserves_month_end_without_drift():
    start = date(2026, 1, 31)
    assert add_months(start, 1) == date(2026, 2, 28)
    assert add_months(start, 2) == date(2026, 3, 31)
    assert add_months(start, 3) == date(2026, 4, 30)
    assert add_months(date(2024, 1, 31), 1) == date(2024, 2, 29)  # leap year


def test_tiny_principal_never_overpays_or_breaks_balance():
    schedule = generate_emi_schedule(10, 12, start_date=date(2026, 1, 1))
    assert sum(row["principal_component"] for row in schedule) == 10
    assert schedule[-1]["outstanding_balance"] == 0
    prev = 10
    for row in schedule:
        assert row["principal_component"] >= 0
        assert prev - row["principal_component"] == row["outstanding_balance"]
        prev = row["outstanding_balance"]


def test_foreclosure_quote():
    quote = calculate_foreclosure_quote(91968)
    assert quote["outstanding_principal"] == 91968
    assert quote["current_month_interest"] == 613
    assert quote["total_settlement"] == 92581
    assert calculate_foreclosure_quote(0)["total_settlement"] == 0


@pytest.mark.parametrize(
    "principal,tenure",
    [(50000, 6), (250000, 24), (500000, 60), (1000000, 120), (100000, 360)],
)
def test_schedule_invariants_across_tenures(principal, tenure):
    schedule = generate_emi_schedule(principal, tenure, start_date=date(2026, 1, 1))
    assert len(schedule) == tenure
    assert sum(row["principal_component"] for row in schedule) == principal
    assert schedule[-1]["outstanding_balance"] == 0
    prev = principal
    for row in schedule:
        assert row["emi_amount"] == row["principal_component"] + row["interest_component"]
        assert prev - row["principal_component"] == row["outstanding_balance"]
        prev = row["outstanding_balance"]
