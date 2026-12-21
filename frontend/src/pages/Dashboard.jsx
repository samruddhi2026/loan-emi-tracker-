
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";

function Dashboard() {
    const [members, setMembers] = useState([]);
    const [loans, setLoans] = useState([]);

    useEffect(() => {
        loadDashboard();
    }, []);

    const loadDashboard = async () => {
        try {
            const memberResponse = await api.get("/members");
            const loanResponse = await api.get("/loans");

            setMembers(memberResponse.data);
            setLoans(loanResponse.data);
        } catch (error) {
            console.error("Dashboard loading failed", error);
        }
    };

    const totalOutstanding = loans.reduce(
        (total, loan) => total + loan.outstanding_balance,
        0
    );

    const formatCurrency = (amount) =>
        new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0
        }).format(amount);

    return (
        <div className="app-layout">
            <Sidebar />

            <main className="main-content">
                <Navbar />

                <h2>Dashboard</h2>

                <div className="dashboard-cards">
                    <div className="dashboard-card">
                        <h3>Total Members</h3>
                        <h2>{members.length}</h2>
                    </div>

                    <div className="dashboard-card">
                        <h3>Total Loans</h3>
                        <h2>{loans.length}</h2>
                    </div>

                    <div className="dashboard-card">
                        <h3>Total Outstanding</h3>
                        <h2>{formatCurrency(totalOutstanding)}</h2>
                    </div>
                </div>

                <div className="dashboard-links">
                    <Link to="/members">Manage Members</Link>
                    <Link to="/loans">Manage Loans</Link>
                    <Link to="/reports">View Reports</Link>
                </div>
            </main>
        </div>
    );
}

export default Dashboard;
