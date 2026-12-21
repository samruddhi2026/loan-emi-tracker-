import sys
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from database import Base, get_db
from main import app


def _make_test_client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    return TestClient(app)


def test_full_api_flow():
    client = _make_test_client()

    # Login
    bad = client.post("/login", json={"username": "admin", "password": "wrong"})
    assert bad.status_code == 401

    ok = client.post("/login", json={"username": "admin", "password": "admin123"})
    assert ok.status_code == 200
    assert ok.json()["status"] is True

    # Member validation: whitespace rejected
    ws = client.post(
        "/members",
        json={"name": "   ", "employee_id": "EMP10", "monthly_salary": 50000},
    )
    assert ws.status_code == 422

    # Create member
    m = client.post(
        "/members",
        json={"name": "Asha Rao", "employee_id": "EMP100", "monthly_salary": 80000},
    )
    assert m.status_code == 201
    member_id = m.json()["id"]

    # Duplicate employee_id rejected
    dup = client.post(
        "/members",
        json={"name": "Asha Dup", "employee_id": "EMP100", "monthly_salary": 80000},
    )
    assert dup.status_code == 400

    # Loan validation: zero tenure rejected, too-small principal rejected
    assert client.post(
        "/loans", json={"member_id": member_id, "principal": 100000, "tenure": 0}
    ).status_code == 422
    assert client.post(
        "/loans", json={"member_id": member_id, "principal": 100, "tenure": 12}
    ).status_code == 422

    # Create valid loan
    loan_res = client.post(
        "/loans", json={"member_id": member_id, "principal": 100000, "tenure": 12}
    )
    assert loan_res.status_code == 201
    loan = loan_res.json()
    assert loan["member_name"] == "Asha Rao"
    assert loan["emi_amount"] == 8699
    assert loan["outstanding_balance"] == 100000
    assert loan["status"] == "Active"

    # Loan detail & ordered schedule
    detail = client.get(f"/loans/{loan['id']}")
    assert detail.status_code == 200
    d = detail.json()
    assert len(d["schedule"]) == 12
    assert [r["emi_number"] for r in d["schedule"]] == list(range(1, 13))
    assert d["schedule"][-1]["outstanding_balance"] == 0
    assert d["foreclosure_settlement"] == 100667

    # Report & CSV export
    rep = client.get("/reports/member-outstanding")
    assert rep.status_code == 200
    assert rep.json()[0]["total_outstanding"] == 100000

    csv_res = client.get("/reports/export-csv")
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]
    assert "Asha Rao" in csv_res.text
    assert "100000" in csv_res.text

    # Foreclose bonus endpoint
    fc = client.post(f"/loans/{loan['id']}/foreclose")
    assert fc.status_code == 200
    assert fc.json()["status"] == "Closed"
    assert fc.json()["total_settlement_amount"] == 100667

    # Cannot foreclose twice
    fc2 = client.post(f"/loans/{loan['id']}/foreclose")
    assert fc2.status_code == 400

    # Report now shows 0 outstanding
    rep_after = client.get("/reports/member-outstanding")
    assert rep_after.json()[0]["total_outstanding"] == 0

    app.dependency_overrides.clear()
