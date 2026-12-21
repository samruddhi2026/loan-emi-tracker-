import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import { formatCurrency } from "../utils/formatCurrency";

const ANNUAL_RATE = 8;

function previewEmi(principal, tenure) {
  const p = Number(principal);
  const n = Number(tenure);
  if (!Number.isFinite(p) || !Number.isFinite(n) || p < 1000 || n <= 0 || n > 360) {
    return null;
  }
  const r = ANNUAL_RATE / (12 * 100);
  const factor = (1 + r) ** n;
  return Math.round((Math.round(p) * r * factor) / (factor - 1));
}

function Loans({ onLogout }) {
  const [members, setMembers] = useState([]);
  const [loans, setLoans] = useState([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    member_id: "",
    principal: "",
    tenure: "",
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [memberRes, loanRes] = await Promise.all([
        api.get("/members"),
        api.get("/loans"),
      ]);
      setMembers(memberRes.data);
      setLoans(loanRes.data);
      if (!form.member_id && memberRes.data.length > 0) {
        setForm((prev) => ({ ...prev, member_id: String(memberRes.data[0].id) }));
      }
    } catch {
      setError("Failed to load loans or members.");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateLoan = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const memberId = Number(form.member_id);
    const principal = Number(form.principal);
    const tenure = Number(form.tenure);

    if (!memberId) {
      setError("Please select a member.");
      return;
    }
    if (!Number.isFinite(principal) || principal < 1000) {
      setError("Principal must be at least ₹1,000.");
      return;
    }
    if (!Number.isInteger(tenure) || tenure <= 0 || tenure > 360) {
      setError("Tenure must be a whole number between 1 and 360 months.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post("/loans", {
        member_id: memberId,
        principal: Math.round(principal),
        tenure,
      });
      setForm((prev) => ({ ...prev, principal: "", tenure: "" }));
      setSuccess(
        `Loan #${res.data.id} created for ${res.data.member_name} — EMI ${formatCurrency(
          res.data.emi_amount
        )}/month.`
      );
      await loadData();
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Failed to create loan.");
    } finally {
      setSubmitting(false);
    }
  };

  const estimatedEmi = previewEmi(form.principal, form.tenure);
  const filteredLoans = loans.filter((loan) =>
    statusFilter === "All" ? true : loan.status === statusFilter
  );

  return (
    <div className="app-layout">
      <Sidebar onLogout={onLogout} />

      <main className="main-content">
        <Navbar title="Loans" />

        <section className="card">
          <div className="card-header">
            <h3>Create New Loan</h3>
            <span className="pill">Fixed {ANNUAL_RATE}% p.a. Reducing Balance</span>
          </div>

          {members.length === 0 && !loading ? (
            <p className="muted">
              Please <Link className="text-link" to="/members">add a member</Link> before creating a loan.
            </p>
          ) : (
            <form className="form-grid" onSubmit={handleCreateLoan}>
              <div>
                <label className="field-label" htmlFor="loan-member">
                  Member
                </label>
                <select
                  id="loan-member"
                  value={form.member_id}
                  onChange={(e) => setForm({ ...form, member_id: e.target.value })}
                  required
                >
                  <option value="">Select member...</option>
                  {members.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.name} ({member.employee_id})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="field-label" htmlFor="loan-principal">
                  Principal Amount (₹)
                </label>
                <input
                  id="loan-principal"
                  type="number"
                  min="1000"
                  max="100000000"
                  step="1"
                  placeholder="e.g. 100000"
                  value={form.principal}
                  onChange={(e) => setForm({ ...form, principal: e.target.value })}
                  required
                />
              </div>

              <div>
                <label className="field-label" htmlFor="loan-tenure">
                  Tenure (months)
                </label>
                <input
                  id="loan-tenure"
                  type="number"
                  min="1"
                  max="360"
                  step="1"
                  placeholder="e.g. 12"
                  value={form.tenure}
                  onChange={(e) => setForm({ ...form, tenure: e.target.value })}
                  required
                />
              </div>

              <div className="form-actions">
                <button className="btn btn-primary" type="submit" disabled={submitting}>
                  {submitting ? "Generating..." : "Create Loan"}
                </button>
              </div>
            </form>
          )}

          {estimatedEmi !== null && (
            <p className="emi-preview">
              Estimated Monthly EMI: <strong>{formatCurrency(estimatedEmi)}</strong> (schedule
              auto-generates on creation)
            </p>
          )}

          {error && <p className="alert alert-error">{error}</p>}
          {success && <p className="alert alert-success">{success}</p>}
        </section>

        <section className="card">
          <div className="card-header">
            <h3>All Loans ({filteredLoans.length})</h3>
            <div className="filter-group">
              {["All", "Active", "Closed"].map((status) => (
                <button
                  key={status}
                  type="button"
                  className={`btn btn-sm ${
                    statusFilter === status ? "btn-primary" : "btn-secondary"
                  }`}
                  onClick={() => setStatusFilter(status)}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <p className="muted">Loading loans...</p>
          ) : filteredLoans.length === 0 ? (
            <p className="muted">No loans match this filter.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Loan #</th>
                    <th>Member</th>
                    <th className="num">Principal</th>
                    <th className="num">Tenure</th>
                    <th className="num">EMI</th>
                    <th className="num">Outstanding</th>
                    <th>Status</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLoans.map((loan) => (
                    <tr key={loan.id}>
                      <td>#{loan.id}</td>
                      <td>
                        {loan.member_name}{" "}
                        <span className="muted-inline">({loan.employee_id})</span>
                      </td>
                      <td className="num">{formatCurrency(loan.principal)}</td>
                      <td className="num">{loan.tenure} mo</td>
                      <td className="num">{formatCurrency(loan.emi_amount)}</td>
                      <td className="num">{formatCurrency(loan.outstanding_balance)}</td>
                      <td>
                        <span
                          className={`badge ${
                            loan.status === "Active" ? "badge-active" : "badge-closed"
                          }`}
                        >
                          {loan.status}
                        </span>
                      </td>
                      <td>
                        <Link className="text-link" to={`/loans/${loan.id}`}>
                          View Schedule →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default Loans;
