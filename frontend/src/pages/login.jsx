import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";

function Login({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");

    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setError("Please enter both username and password.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await api.post("/login", {
        username: trimmedUser,
        password,
      });

      if (response.data.status) {
        onLogin?.();
        navigate("/dashboard", { replace: true });
      }
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(detail || "Unable to connect to the server. Is the backend running?");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-container">
      <form className="login-box" onSubmit={handleLogin}>
        <h1>Loan EMI Tracker</h1>
        <p className="subtitle">Staff portal · 8% p.a. reducing balance</p>

        <label className="field-label" htmlFor="username">
          Username
        </label>
        <input
          id="username"
          type="text"
          placeholder="Enter username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          required
        />

        <label className="field-label" htmlFor="password">
          Password
        </label>
        <input
          id="password"
          type="password"
          placeholder="Enter password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          required
        />

        {error && <p className="alert alert-error">{error}</p>}

        <button className="btn btn-primary btn-block" type="submit" disabled={submitting}>
          {submitting ? "Signing in..." : "Login"}
        </button>

        <p className="demo-hint">
          Demo credentials: <code>admin</code> / <code>admin123</code>
        </p>
      </form>
    </div>
  );
}

export default Login;
