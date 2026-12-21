
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Members from "./pages/Members";
import Loans from "./pages/Loans";
import LoanDetails from "./pages/LoanDetails";
import Reports from "./pages/Reports";

function App() {
    const isLoggedIn = localStorage.getItem("loggedIn");

    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<Login />} />

                <Route
                    path="/dashboard"
                    element={isLoggedIn ? <Dashboard /> : <Navigate to="/" />}
                />

                <Route
                    path="/members"
                    element={isLoggedIn ? <Members /> : <Navigate to="/" />}
                />

                <Route
                    path="/loans"
                    element={isLoggedIn ? <Loans /> : <Navigate to="/" />}
                />

                <Route
                    path="/loans/:id"
                    element={isLoggedIn ? <LoanDetails /> : <Navigate to="/" />}
                />

                <Route
                    path="/reports"
                    element={isLoggedIn ? <Reports /> : <Navigate to="/" />}
                />
            </Routes>
        </BrowserRouter>
    );
}

export default App;
