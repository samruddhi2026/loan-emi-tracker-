import { NavLink, useNavigate } from "react-router-dom";

function Sidebar({ onLogout }) {
  const navigate = useNavigate();

  const logout = () => {
    onLogout?.();
    navigate("/", { replace: true });
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <h2>Loan Tracker</h2>
        <span className="brand-sub">8% Reducing Balance</span>
      </div>

      <nav className="sidebar-nav">
        <NavLink to="/dashboard">Dashboard</NavLink>
        <NavLink to="/members">Members</NavLink>
        <NavLink to="/loans">Loans</NavLink>
        <NavLink to="/reports">Reports</NavLink>
      </nav>

      <button className="btn btn-secondary logout-btn" onClick={logout}>
        Logout
      </button>
    </aside>
  );
}

export default Sidebar;
