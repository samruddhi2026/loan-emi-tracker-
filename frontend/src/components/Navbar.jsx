function Navbar({ title = "Loan EMI Tracker" }) {
  return (
    <header className="navbar">
      <div>
        <h2>{title}</h2>
      </div>
      <span className="user-badge">Admin</span>
    </header>
  );
}

export default Navbar;
