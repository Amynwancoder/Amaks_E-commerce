import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { formatNaira } from '../utils/pricing';
import { getStoredToken } from '../utils/storage';

export default function CustomerDashboard({ user, onLogout, onNavigate }) {
  const [myOrders, setMyOrders] = useState([]);
  const [myOrdersLoading, setMyOrdersLoading] = useState(
    () => Boolean(user && user.role !== 'admin' && getStoredToken())
  );
  const [myOrdersError, setMyOrdersError] = useState('');

  useEffect(() => {
    if (!user || user.role === 'admin') return;

    const token = getStoredToken();
    if (!token) return;

    let cancelled = false;

    apiRequest('/orders/my-orders', { token })
      .then((data) => {
        if (!cancelled) {
          setMyOrdersError('');
          setMyOrders(data.orders || []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setMyOrdersError(err.message || 'Could not connect to the server.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setMyOrdersLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleNav = (e, to) => {
    e.preventDefault();
    onNavigate(to);
  };

  if (!user) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <a href="/" className="auth-brand" onClick={(e) => handleNav(e, '/')}>
            AMAKS <span>PERFUMERY</span>
          </a>
          <h2>Sign In Required</h2>
          <p>Please log in or create an account to view your dashboard.</p>
          <a
            className="auth-submit"
            href="/login"
            onClick={(e) => handleNav(e, '/login')}
          >
            Login
          </a>
          <p className="auth-switch">
            Don&apos;t have an account?{' '}
            <a href="/register" onClick={(e) => handleNav(e, '/register')}>
              Register
            </a>
          </p>
        </div>
      </div>
    );
  }

  if (user.role === 'admin') {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <h2>Administrator Account</h2>
          <p>Continue to the administration dashboard.</p>
          <a
            className="auth-submit"
            href="/admin/dashboard"
            onClick={(e) => handleNav(e, '/admin/dashboard')}
          >
            Go to Admin Dashboard
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <header className="admin-header">
        <a href="/" className="logo" onClick={(e) => handleNav(e, '/')}>
          AMAKS <span>PERFUMERY</span>
        </a>
        <div className="nav-actions">
          <a className="cart-btn" href="/" onClick={(e) => handleNav(e, '/')}>
            Shop
          </a>
          <button className="cart-btn" onClick={onLogout}>Logout</button>
        </div>
      </header>

      <main className="admin-content">
        <p className="eyebrow">CUSTOMER DASHBOARD</p>
        <h1>Welcome, {user.full_name}</h1>

        <div className="admin-grid">
          <div className="admin-card">
            <h3>Account Type</h3>
            <h2>{user.customer_type === 'wholesale' ? 'Wholesale' : 'Retail'}</h2>
          </div>

          <div className="admin-card">
            <h3>Account Status</h3>
            <h2>
              {user.customer_type === 'wholesale'
                ? (user.wholesale_approved ? 'Approved' : 'Pending')
                : 'Active'}
            </h2>
          </div>

          <div className="admin-card">
            <h3>My Orders</h3>
            <h2>{myOrders.length}</h2>
          </div>
        </div>

        <section className="admin-card">
          <h2>Account Details</h2>
          <p>Email: {user.email}</p>
          <p>
            Ready to explore our fragrances?{' '}
            <a href="/" onClick={(e) => handleNav(e, '/')}>
              Browse the collection
            </a>
          </p>
        </section>

        <section className="admin-card">
          <h2>My Orders ({myOrders.length})</h2>

          {myOrdersError && <p className="auth-error">{myOrdersError}</p>}

          {myOrdersLoading ? (
            <p>Loading your orders...</p>
          ) : myOrders.length === 0 ? (
            <p>You have not placed any orders yet.</p>
          ) : (
            <div className="admin-product-list">
              {myOrders.map((order) => (
                <div className="admin-product" key={order.id}>
                  <div>
                    <h3>Order #{order.id}</h3>
                    <p>Status: {order.order_status}</p>
                    <p>Delivery Address: {order.delivery_address}</p>
                    <p>Total: {formatNaira(order.total_amount)}</p>
                    <p>Date: {new Date(order.created_at).toLocaleDateString()}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
