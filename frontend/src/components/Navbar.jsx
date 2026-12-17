export default function Navbar({
  user,
  cartCount,
  onToggleCart,
  onLogout,
  onNavigate
}) {
  const handleNav = (e, to) => {
    e.preventDefault();
    onNavigate(to);
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <a
          href="/"
          className="logo"
          onClick={(e) => handleNav(e, '/')}
        >
          AMAKS <span>PERFUMERY</span>
        </a>

        <nav className="nav-links" aria-label="Main navigation">
          <a href="#home">Home</a>
          <a href="#categories">Collections</a>
          <a href="#shop">Shop</a>
          <a href="#contact">Contact</a>
        </nav>

        <div className="nav-actions">
          {user ? (
            <>
              <span className="nav-greeting">
                Hi, {user.full_name?.split(' ')[0] || 'Guest'}
              </span>
              {user.role !== 'admin' && (
                <a
                  className="nav-pill-btn nav-pill-outline"
                  href="/dashboard"
                  onClick={(e) => handleNav(e, '/dashboard')}
                >
                  Dashboard
                </a>
              )}
              <button
                type="button"
                className="nav-pill-btn nav-pill-outline"
                onClick={onLogout}
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <a
                className="nav-pill-btn nav-pill-outline"
                href="/login"
                onClick={(e) => handleNav(e, '/login')}
              >
                Login
              </a>
              <a
                className="nav-pill-btn nav-pill-outline"
                href="/register"
                onClick={(e) => handleNav(e, '/register')}
              >
                Register
              </a>
            </>
          )}

          <button
            type="button"
            className="cart-btn"
            onClick={onToggleCart}
            aria-label={`Open shopping cart with ${cartCount} items`}
          >
            Cart ({cartCount})
          </button>
        </div>
      </div>
    </header>
  );
}
