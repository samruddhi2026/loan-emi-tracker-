import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import { formatCurrency } from "../utils/formatCurrency";

function Dashboard({ onLogout }) {
  const [members, setMembers] = useState([]);
  const [loans, setLoans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    setLoading(true);
    setError("");
    try {
      const [memberResponse, loanResponse] = await Promise.all([
        api.get("/members"),
        api.get("/loans"),
      ]);
      setMembers(memberResponse.data);
      setLoans(loanResponse.data);
    } catch {
      setError("Failed to load dashboard data. Please ensure the API server is running.");
    } finally {
      setLoading(false);
    }
  };

  const activeLoans = loans.filter((loan) => loan.status === "Active");
  const totalOutstanding = activeLoans.reduce(
    (sum, loan) => sum + loan.outstanding_balance,
    0
  );

  return (
    <div className="app-layout">
      <Sidebar onLogout={onLogout} />

      <main className="main-content">
        <Navbar title="Dashboard" />

        {error && <div className="alert alert-error">{error}</div>}

        <div className="stats-grid">
          <div className="stat-card">
            <span className="stat-label">Total Members</span>
            <strong className="stat-value">{loading ? "—" : members.length}</strong>
          </div>

          <div className="stat-card">
            <span className="stat-label">Total Loans</span>
            <strong className="stat-value">{loading ? "—" : loans.length}</strong>
          </div>

          <div className="stat-card">
            <span className="stat-label">Active Loans</span>
            <strong className="stat-value">{loading ? "—" : activeLoans.length}</strong>
          </div>

          <div className="stat-card stat-card-accent">
            <span className="stat-label">Total Outstanding</span>
            <strong className="stat-value">
              {loading ? "—" : formatCurrency(totalOutstanding)}
            </strong>
          </div>
        </div>

        <section className="card">
          <div className="card-header">
            <h3>Recent Loans</h3>
            <Link className="btn btn-secondary btn-sm" to="/loans">
              View All Loans
            </Link>
          </div>

          {loading ? (
            <p className="muted">Loading loans...</p>
          ) : loans.length === 0 ? (
            <p className="muted">No loans yet. Create a member and issue your first loan.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Loan #</th>
                    <th>Member</th>
                    <th className="num">Principal</th>
                    <th className="num">Tenure</th>
                    <th className="num">Outstanding</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {loans.slice(0, 5).map((loan) => (
                    <tr key={loan.id}>
                      <td>#{loan.id}</td>
                      <td>{loan.member_name}</td>
                      <td className="num">{formatCurrency(loan.principal)}</td>
                      <td className="num">{loan.tenure} mo</td>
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
                          Schedule →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="quick-links">
          <Link className="btn btn-primary" to="/members">
            Manage Members
          </Link>
          <Link className="btn btn-primary" to="/loans">
            Create / Manage Loans
          </Link>
          <Link className="btn btn-secondary" to="/reports">
            View Outstanding Report
          </Link>
        </div>
      </main>
    </div>
  );
}

export default Dashboard;
