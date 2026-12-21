# Loan EMI Tracker

A small full-stack loan management app built for managing members, issuing **8% p.a. reducing-balance loans**, auto-generating month-by-month EMI repayment schedules, tracking outstanding balances, and exporting member-wise reports to CSV.

---

## Tech Stack

- **Backend:** FastAPI + SQLAlchemy + SQLite (`backend/`) — fast to build, automatic OpenAPI docs at `/docs`, clear separation between database models, validation schemas, API routes, and EMI math.
- **Frontend:** React 18 + Vite + React Router + Axios (`frontend/`) — lightweight, modular page structure, Indian Rupee formatting via `Intl.NumberFormat("en-IN")`.
- **Tests:** Pytest (`backend/tests/`) — unit tests for EMI math invariants and end-to-end API integration tests.

---

## How to Run Locally

### 1. Start the Backend (FastAPI)

From the project root:

```powershell
cd backend
.\venv\Scripts\activate      # On macOS/Linux: source venv/bin/activate
pip install -r ..\requirements.txt
uvicorn main:app --reload
```

- API runs at: `http://127.0.0.1:8000`
- Interactive API docs: `http://127.0.0.1:8000/docs`
- On first startup, SQLite (`loan_emi_tracker.db`) is automatically created and seeded with **3 demo members and 3 loans** (2 Active, 1 Closed).

### 2. Start the Frontend (React + Vite)

Open a second terminal from the project root:

```powershell
cd frontend
npm install
npm run dev
```

- App runs at: `http://localhost:5173`
- **Demo login credentials:** `admin` / `admin123`

### 3. Run Backend Tests

```powershell
cd backend
.\venv\Scripts\python.exe -m pytest tests -v
```

---

## Features Implemented

### Core Requirements
- **Login screen** (`POST /login` with JSON body; demo credentials `admin` / `admin123`)
- **Dashboard** with live totals (Members, Total Loans, Active Loans, Total Outstanding in `₹`) and recent loans
- **Members** — list all members, add new member (name, unique employee ID, monthly salary) with client + server validation
- **Loans** — create loans with principal + tenure at fixed **8% p.a. reducing balance**, live EMI preview, list loans with member name, principal, tenure, EMI, outstanding balance, and status (`Active` / `Closed`)
- **Loan Details** — prominent current outstanding principal at top, full EMI schedule table (EMI #, Due Date, EMI Amount, Principal, Interest, Outstanding Balance after EMI), and totals row
- **Report & CSV Export** — member-wise outstanding balance report across active loans + working **Export to CSV** button

### Bonus Features Included
- **Foreclosure:** early closure button on active loan details (`settlement = remaining outstanding principal + current month's interest`, all future interest waived, sets status to `Closed`)
- **Search & filter:** member search (name/employee ID) and loan status filter (`All` / `Active` / `Closed`)
- **Automated tests:** `pytest` unit tests for reducing-balance math, edge cases, and API integration tests

---

## Understanding the EMI Math

All loans use **8% per annum on a reducing-balance basis**:

```text
monthly_rate (r) = 8 / (12 * 100) = 0.006666...
EMI = P * r * (1 + r)^n / ((1 + r)^n - 1)
```

For `P = ₹1,00,000`, `n = 12 months`:
- Fixed rounded EMI = **₹8,699**
- **Month 1:** interest on `₹1,00,000` = `₹667`, principal paid = `₹8,032`, remaining balance = `₹91,968`
- **Month 2:** interest on `₹91,968` = `₹613` (lower because balance dropped!), principal paid = `₹8,086`, remaining balance = `₹83,882`
- **Month 12:** interest on `₹8,639` = `₹58`, principal paid = exact remaining `₹8,639`, final EMI = `₹8,697` (absorbs accumulated whole-rupee rounding), remaining balance = **`₹0`**

### Key Assumptions
- All displayed amounts and schedule rows are rounded to whole rupees (`₹1,23,456` using `en-IN` grouping).
- Minimum principal is `₹1,000` and tenure is `1–360` months to prevent trivial ₹1 rounding anomalies.
- CSV export outputs unformatted numeric values (e.g. `100000`) so spreadsheet tools can sum columns cleanly, while sanitizing strings against formula injection.
- Hardcoded mock auth (`admin` / `admin123`) is used per assignment scope; no JWT/cookies are issued.
- Because individual EMIs are rounded to whole rupees, long tenures (e.g. 20–30 years) show a larger rounding adjustment on the final row so the loan still closes cleanly at `₹0`.

---

## AI Usage Notes

- **AI-assisted:** Code review/bug fixing, missing frontend page scaffolding (`Members`, `Loans`, `LoanDetails`, `Reports`, `style.css`), `seed.py`, `pytest` test suite, and README drafting.
- **Reviewed & understood:** Reducing-balance formula and rounding behavior (`emi_calculator.py`), FastAPI endpoint structure, SQLAlchemy models/relationships, and React routing/auth state.

*(Update this section honestly before submitting to reflect exactly which parts you wrote, edited, and reviewed yourself.)*

---

## What I'd Improve With More Time

- Add EMI-by-EMI repayment tracking (mark individual instalments as Paid with payment date and update `outstanding_balance` automatically).
- Add real authentication (hashed passwords with bcrypt + JWT tokens + protected backend routes).
- Add top-up loan eligibility check (only allow top-up once ≥ 33% of principal is repaid).
- Add Alembic migrations instead of `Base.metadata.create_all`.
- Add frontend component tests (Vitest + React Testing Library).
