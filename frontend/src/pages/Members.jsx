import { useEffect, useState } from "react";
import api from "../services/api";
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import { formatCurrency } from "../utils/formatCurrency";

function Members({ onLogout }) {
  const [members, setMembers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    name: "",
    employee_id: "",
    monthly_salary: "",
  });

  useEffect(() => {
    loadMembers();
  }, []);

  const loadMembers = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/members");
      setMembers(response.data);
    } catch {
      setError("Could not load members. Please verify the backend is running.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const name = form.name.trim();
    const employeeId = form.employee_id.trim();
    const salary = Number(form.monthly_salary);

    if (name.length < 2) {
      setError("Name must be at least 2 characters.");
      return;
    }
    if (!employeeId) {
      setError("Employee / Member ID is required.");
      return;
    }
    if (!Number.isFinite(salary) || salary <= 0) {
      setError("Monthly salary must be greater than zero.");
      return;
    }

    setSubmitting(true);
    try {
      await api.post("/members", {
        name,
        employee_id: employeeId,
        monthly_salary: salary,
      });
      setForm({ name: "", employee_id: "", monthly_salary: "" });
      setSuccess(`Member "${name}" added successfully.`);
      await loadMembers();
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Failed to add member.");
    } finally {
      setSubmitting(false);
    }
  };

  const filteredMembers = members.filter((member) => {
    const query = search.trim().toLowerCase();
    if (!query) return true;
    return (
      member.name.toLowerCase().includes(query) ||
      member.employee_id.toLowerCase().includes(query)
    );
  });

  return (
    <div className="app-layout">
      <Sidebar onLogout={onLogout} />

      <main className="main-content">
        <Navbar title="Members" />

        <section className="card">
          <h3>Add New Member</h3>
          <form className="form-grid" onSubmit={handleSubmit}>
            <div>
              <label className="field-label" htmlFor="member-name">
                Full Name
              </label>
              <input
                id="member-name"
                type="text"
                placeholder="e.g. Kavita Sharma"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="field-label" htmlFor="employee-id">
                Employee / Member ID
              </label>
              <input
                id="employee-id"
                type="text"
                placeholder="e.g. EMP004"
                value={form.employee_id}
                onChange={(e) => setForm({ ...form, employee_id: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="field-label" htmlFor="monthly-salary">
                Monthly Salary (₹)
              </label>
              <input
                id="monthly-salary"
                type="number"
                min="1"
                step="1"
                placeholder="e.g. 65000"
                value={form.monthly_salary}
                onChange={(e) => setForm({ ...form, monthly_salary: e.target.value })}
                required
              />
            </div>

            <div className="form-actions">
              <button className="btn btn-primary" type="submit" disabled={submitting}>
                {submitting ? "Adding..." : "Add Member"}
              </button>
            </div>
          </form>

          {error && <p className="alert alert-error">{error}</p>}
          {success && <p className="alert alert-success">{success}</p>}
        </section>

        <section className="card">
          <div className="card-header">
            <h3>All Members ({filteredMembers.length})</h3>
            <input
              className="search-input"
              type="search"
              placeholder="Search name or ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {loading ? (
            <p className="muted">Loading members...</p>
          ) : filteredMembers.length === 0 ? (
            <p className="muted">No matching members found.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Employee ID</th>
                    <th>Name</th>
                    <th className="num">Monthly Salary</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMembers.map((member) => (
                    <tr key={member.id}>
                      <td>#{member.id}</td>
                      <td>
                        <code>{member.employee_id}</code>
                      </td>
                      <td>{member.name}</td>
                      <td className="num">{formatCurrency(member.monthly_salary)}</td>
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

export default Members;
