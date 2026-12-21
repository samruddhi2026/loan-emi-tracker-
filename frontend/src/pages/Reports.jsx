import { useEffect, useState } from "react";
import api, { API_BASE_URL } from "../services/api";
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import { formatCurrency } from "../utils/formatCurrency";

function Reports({ onLogout }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    loadReport();
  }, []);

  const loadReport = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/reports/member-outstanding");
      setRows(response.data);
    } catch {
      setError("Failed to load member-wise outstanding report.");
    } finally {
      setLoading(false);
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    setError("");
    try {
      const response = await fetch(`${API_BASE_URL}/reports/export-csv`);
      if (!response.ok) {
        throw new Error("Export failed");
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "member_outstanding.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setError("Failed to export CSV. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  const grandTotal = rows.reduce((sum, row) => sum + row.total_outstanding, 0);
  const totalActiveLoans = rows.reduce((sum, row) => sum + row.active_loans, 0);

  return (
    <div className="app-layout">
      <Sidebar onLogout={onLogout} />

      <main className="main-content">
        <Navbar title="Reports" />

        {error && <div className="alert alert-error">{error}</div>}

        <section className="card">
          <div className="card-header">
            <div>
              <h3>Member-wise Outstanding Report</h3>
              <p className="muted">
                Aggregated outstanding principal across all active loans per member.
              </p>
            </div>
            <button
              className="btn btn-primary"
              onClick={handleExportCsv}
              disabled={exporting || loading}
            >
              {exporting ? "Exporting..." : "Export to CSV"}
            </button>
          </div>

          {loading ? (
            <p className="muted">Loading report...</p>
          ) : rows.length === 0 ? (
            <p className="muted">No members available yet.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Employee ID</th>
                    <th>Member Name</th>
                    <th className="num">Active Loans</th>
                    <th className="num">Total Loans</th>
                    <th className="num">Total Outstanding</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.member_id}>
                      <td>#{row.member_id}</td>
                      <td>
                        <code>{row.employee_id}</code>
                      </td>
                      <td>{row.member_name}</td>
                      <td className="num">{row.active_loans}</td>
                      <td className="num">{row.total_loans}</td>
                      <td className="num">{formatCurrency(row.total_outstanding)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3}>
                      <strong>Grand Total</strong>
                    </td>
                    <td className="num">
                      <strong>{totalActiveLoans}</strong>
                    </td>
                    <td className="num">
                      <strong>{rows.reduce((s, r) => s + r.total_loans, 0)}</strong>
                    </td>
                    <td className="num">
                      <strong>{formatCurrency(grandTotal)}</strong>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default Reports;
