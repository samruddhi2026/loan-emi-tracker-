
import { Link, useNavigate } from "react-router-dom";

function Sidebar() {
    const navigate = useNavigate();

    const logout = () => {
        localStorage.removeItem("loggedIn");
        navigate("/");
    };

    return (
        <aside className="sidebar">
            <h2>Loan Tracker</h2>

            <nav>
                <Link to="/dashboard">Dashboard</Link>
                <Link to="/members">Members</Link>
                <Link to="/loans">Loans</Link>
                <Link to="/reports">Reports</Link>
            </nav>

            <button onClick={logout}>Logout</button>
        </aside>
    );
}

export default Sidebar;
