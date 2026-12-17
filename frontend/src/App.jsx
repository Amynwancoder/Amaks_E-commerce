import './App.css';
import { useEffect, useState } from 'react';
import { apiRequest } from './api/client';
import AdminDashboard from './pages/AdminDashboard';
import AuthPage from './pages/AuthPage';
import CustomerDashboard from './pages/CustomerDashboard';
import StorefrontPage from './pages/StorefrontPage';
import {
  clearAuthStorage,
  getStoredCart,
  getStoredToken,
  getStoredUser,
  setStoredCart,
  setStoredToken,
  setStoredUser
} from './utils/storage';

function App() {
  const [path, setPath] = useState(() => window.location.pathname);
  const [user, setUser] = useState(() => getStoredUser());
  const [cart, setCart] = useState(() => getStoredCart());

  useEffect(() => {
    setStoredCart(cart);
  }, [cart]);

  useEffect(() => {
    const handlePopState = () => {
      setPath(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;

    let cancelled = false;

    apiRequest('/auth/me', { token })
      .then((data) => {
        if (!cancelled && data.user) {
          setUser(data.user);
          setStoredUser(data.user);
        }
      })
      .catch((err) => {
        if (!cancelled && err.status === 401) {
          clearAuthStorage();
          setUser(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const navigate = (to) => {
    if (to !== window.location.pathname) {
      window.history.pushState({}, '', to);
      setPath(to);
      window.scrollTo(0, 0);
    }
  };

  const handleAuthSuccess = (token, nextUser) => {
    setStoredToken(token);
    setStoredUser(nextUser);
    setUser(nextUser);
  };

  const handleUserUpdate = (nextUser) => {
    setStoredUser(nextUser);
    setUser(nextUser);
  };

  const handleLogout = () => {
    clearAuthStorage();
    setUser(null);
    navigate('/');
  };

  if (path === '/dashboard') {
    return (
      <CustomerDashboard
        user={user}
        onLogout={handleLogout}
        onNavigate={navigate}
        onUserUpdate={handleUserUpdate}
      />
    );
  }

  if (path === '/admin/dashboard') {
    return (
      <AdminDashboard
        user={user}
        onLogout={handleLogout}
        onNavigate={navigate}
      />
    );
  }

  if (
    path === '/login' ||
    path === '/register' ||
    path === '/admin/login'
  ) {
    return (
      <AuthPage
        path={path}
        onAuthSuccess={handleAuthSuccess}
        onNavigate={navigate}
      />
    );
  }

  return (
    <StorefrontPage
      user={user}
      cart={cart}
      setCart={setCart}
      onLogout={handleLogout}
      onNavigate={navigate}
      onUserUpdate={handleUserUpdate}
    />
  );
}

export default App;
