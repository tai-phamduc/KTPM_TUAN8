function Navbar({ currentPage, onNavigate, cartCount, countdown, fullName, onLogout }) {
  return (
    <header className="top-bar">
      <div>
        <h1 className="brand">FLASH SALE</h1>
        <p className="countdown">Ends in {countdown}</p>
      </div>
      <nav className="nav-links">
        <button
          type="button"
          className={currentPage === 'products' ? 'nav-btn active' : 'nav-btn'}
          onClick={() => onNavigate('products')}
        >
          Products
        </button>
        <button
          type="button"
          className={currentPage === 'cart' ? 'nav-btn active' : 'nav-btn'}
          onClick={() => onNavigate('cart')}
        >
          Cart ({cartCount})
        </button>
        <span className="user-pill">Hello, {fullName}</span>
        <button type="button" className="nav-btn logout-btn" onClick={onLogout}>
          Logout
        </button>
      </nav>
    </header>
  );
}

export default Navbar;
