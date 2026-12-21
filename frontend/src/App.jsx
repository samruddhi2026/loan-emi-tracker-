import { useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Members from "./pages/Members";
import Loans from "./pages/Loans";
import LoanDetails from "./pages/LoanDetails";
import Reports from "./pages/Reports";

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(
    () => localStorage.getItem("loggedIn") === "true"
  );

  const handleLogin = () => {
    localStorage.setItem("loggedIn", "true");
    setIsLoggedIn(true);
  };

  const handleLogout = () => {
    localStorage.removeItem("loggedIn");
    setIsLoggedIn(false);
  };

  const protect = (element) =>
    isLoggedIn ? element : <Navigate to="/" replace />;

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            isLoggedIn ? (
              <Navigate to="/dashboard" replace />
            ) : (
              <Login onLogin={handleLogin} />
            )
          }
        />

        <Route
          path="/dashboard"
          element={protect(<Dashboard onLogout={handleLogout} />)}
        />
        <Route
          path="/members"
          element={protect(<Members onLogout={handleLogout} />)}
        />
        <Route
          path="/loans"
          element={protect(<Loans onLogout={handleLogout} />)}
        />
        <Route
          path="/loans/:id"
          element={protect(<LoanDetails onLogout={handleLogout} />)}
        />
        <Route
          path="/reports"
          element={protect(<Reports onLogout={handleLogout} />)}
        />

        <Route path="*" element={<Navigate to={isLoggedIn ? "/dashboard" : "/"} replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
