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
      <div className="logo">AMAKS <span>PERFUMERY</span></div>

      <nav>
        <a href="#home">Home</a>
        <a href="#shop">Shop</a>
        <a href="#categories">Collections</a>
        <a href="#contact">Contact</a>
      </nav>

      <div className="nav-actions">
        {user ? (
          <>
            <span>Hi, {user.full_name.split(' ')[0]}</span>
            <a
              className="cart-btn"
              href={user.role === 'admin' ? '/admin/dashboard' : '/dashboard'}
              onClick={(e) =>
                handleNav(
                  e,
                  user.role === 'admin' ? '/admin/dashboard' : '/dashboard'
                )
              }
            >
              Dashboard
            </a>
            <button className="cart-btn" onClick={onLogout}>Logout</button>
          </>
        ) : (
          <>
            <a
              className="cart-btn"
              href="/login"
              onClick={(e) => handleNav(e, '/login')}
            >
              Login
            </a>
            <a
              className="cart-btn"
              href="/register"
              onClick={(e) => handleNav(e, '/register')}
            >
              Register
            </a>
          </>
        )}
        <a
          className="admin-nav-link"
          href="/admin/login"
          onClick={(e) => handleNav(e, '/admin/login')}
        >
          Admin
        </a>
        <button className="cart-btn" onClick={onToggleCart}>
          Cart ({cartCount})
        </button>
      </div>
    </header>
  );
}
