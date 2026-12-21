import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../services/api";
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import { formatCurrency } from "../utils/formatCurrency";

function formatDate(isoDate) {
  return new Date(`${isoDate}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function LoanDetails({ onLogout }) {
  const { id } = useParams();
  const [loan, setLoan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [foreclosing, setForeclosing] = useState(false);

  useEffect(() => {
    loadLoanDetails();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const loadLoanDetails = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get(`/loans/${id}`);
      setLoan(response.data);
    } catch (err) {
      setError(
        err.response?.status === 404
          ? "Loan not found."
          : "Failed to load loan details."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleForeclose = async () => {
    if (!loan || loan.status === "Closed") return;

    const confirmed = window.confirm(
      `Foreclose Loan #${loan.id} for ${loan.member_name}?\n\n` +
        `Outstanding Principal: ${formatCurrency(loan.outstanding_balance)}\n` +
        `Current Month Interest: ${formatCurrency(loan.foreclosure_interest)}\n` +
        `Total Settlement (future interest waived): ${formatCurrency(
          loan.foreclosure_settlement
        )}`
    );
    if (!confirmed) return;

    setForeclosing(true);
    setError("");
    setSuccess("");
    try {
      const res = await api.post(`/loans/${loan.id}/foreclose`);
      setSuccess(
        `Loan closed early. Settlement recorded: ${formatCurrency(
          res.data.total_settlement_amount
        )} (interest waived for remaining months).`
      );
      await loadLoanDetails();
    } catch (err) {
      setError(err.response?.data?.detail || "Foreclosure failed.");
    } finally {
      setForeclosing(false);
    }
  };

  const totalEmi = loan?.schedule.reduce((s, r) => s + r.emi_amount, 0) ?? 0;
  const totalPrincipal =
    loan?.schedule.reduce((s, r) => s + r.principal_component, 0) ?? 0;
  const totalInterest =
    loan?.schedule.reduce((s, r) => s + r.interest_component, 0) ?? 0;

  return (
    <div className="app-layout">
      <Sidebar onLogout={onLogout} />

      <main className="main-content">
        <Navbar title={loan ? `Loan #${loan.id} Details` : "Loan Details"} />

        <Link className="back-link" to="/loans">
          ← Back to Loans
        </Link>

        {error && <div className="alert alert-error">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        {loading ? (
          <div className="card">
            <p className="muted">Loading repayment schedule...</p>
          </div>
        ) : loan ? (
          <>
            <div className="stats-grid">
              <div className="stat-card stat-card-accent">
                <span className="stat-label">Current Outstanding Principal</span>
                <strong className="stat-value">
                  {formatCurrency(loan.outstanding_balance)}
                </strong>
              </div>

              <div className="stat-card">
                <span className="stat-label">Original Principal</span>
                <strong className="stat-value">{formatCurrency(loan.principal)}</strong>
              </div>

              <div className="stat-card">
                <span className="stat-label">Monthly EMI</span>
                <strong className="stat-value">{formatCurrency(loan.emi_amount)}</strong>
              </div>

              <div className="stat-card">
                <span className="stat-label">Status</span>
                <strong className="stat-value">
                  <span
                    className={`badge ${
                      loan.status === "Active" ? "badge-active" : "badge-closed"
                    }`}
                  >
                    {loan.status}
                  </span>
                </strong>
              </div>
            </div>

            <section className="card loan-meta-bar">
              <div>
                <strong>Member:</strong> {loan.member_name} ({loan.employee_id})
              </div>
              <div>
                <strong>Tenure:</strong> {loan.tenure} months
              </div>
              <div>
                <strong>Interest Rate:</strong> {loan.interest_rate}% p.a. (reducing balance)
              </div>
              <div>
                <strong>Total Scheduled Interest:</strong> {formatCurrency(totalInterest)}
              </div>

              {loan.status === "Active" && (
                <button
                  className="btn btn-danger btn-sm"
                  onClick={handleForeclose}
                  disabled={foreclosing}
                >
                  {foreclosing
                    ? "Closing..."
                    : `Foreclose (${formatCurrency(loan.foreclosure_settlement)})`}
                </button>
              )}
            </section>

            <section className="card">
              <div className="card-header">
                <h3>EMI Repayment Schedule</h3>
                <span className="muted">{loan.schedule.length} monthly instalments</span>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th className="num">EMI #</th>
                      <th>Due Date</th>
                      <th className="num">EMI Amount</th>
                      <th className="num">Principal</th>
                      <th className="num">Interest</th>
                      <th className="num">Outstanding Balance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loan.schedule.map((row) => (
                      <tr key={row.emi_number}>
                        <td className="num">{row.emi_number}</td>
                        <td>{formatDate(row.due_date)}</td>
                        <td className="num">{formatCurrency(row.emi_amount)}</td>
                        <td className="num">{formatCurrency(row.principal_component)}</td>
                        <td className="num">{formatCurrency(row.interest_component)}</td>
                        <td className="num">{formatCurrency(row.outstanding_balance)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={2}>
                        <strong>Total</strong>
                      </td>
                      <td className="num">
                        <strong>{formatCurrency(totalEmi)}</strong>
                      </td>
                      <td className="num">
                        <strong>{formatCurrency(totalPrincipal)}</strong>
                      </td>
                      <td className="num">
                        <strong>{formatCurrency(totalInterest)}</strong>
                      </td>
                      <td className="num">
                        <strong>{formatCurrency(0)}</strong>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}

export default LoanDetails;
