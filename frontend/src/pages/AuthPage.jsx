import { useState } from 'react';
import { apiRequest } from '../api/client';

export default function AuthPage({ path, onAuthSuccess, onNavigate }) {
  const isRegister = path === '/register';
  const isAdminLogin = path === '/admin/login';

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    customer_type: 'retail'
  });
  const [message, setMessage] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const handleNav = (e, to) => {
    e.preventDefault();
    setMessage('');
    setAuthError('');
    onNavigate(to);
  };

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setAuthError('');
    setAuthLoading(true);

    const endpoint = isRegister ? '/auth/register' : '/auth/login';
    const payload = isRegister
      ? form
      : { email: form.email, password: form.password };

    try {
      const data = await apiRequest(endpoint, {
        method: 'POST',
        body: payload
      });

      if (!isRegister && isAdminLogin && data.user?.role !== 'admin') {
        throw new Error('This account is not authorized as an administrator.');
      }

      if (data.token && data.user) {
        onAuthSuccess(data.token, data.user);
        const destination =
          data.user.role === 'admin'
            ? '/admin/dashboard'
            : isRegister
              ? '/dashboard'
              : '/';
        onNavigate(destination);
        return;
      }

      if (isRegister) {
        setMessage('Registration successful! You can now log in.');
        setForm({
          full_name: '',
          email: form.email,
          phone: '',
          password: '',
          customer_type: 'retail'
        });
      }
    } catch (err) {
      setAuthError(err.message || 'Something went wrong.');
    } finally {
      setAuthLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <a
          href="/"
          className="auth-brand"
          onClick={(e) => handleNav(e, '/')}
        >
          AMAKS <span>PERFUMERY</span>
        </a>

        <p className="eyebrow">
          {isAdminLogin ? 'ADMINISTRATION' : 'WELCOME TO AMAKS'}
        </p>

        <h2>
          {isRegister
            ? 'Create Your Account'
            : isAdminLogin
              ? 'Admin Login'
              : 'Welcome Back'}
        </h2>

        <p>
          {isRegister
            ? 'Join Amaks Perfumery today.'
            : isAdminLogin
              ? 'Sign in to manage your store.'
              : 'Log in to your Amaks customer account.'}
        </p>

        {message && <p className="auth-success">{message}</p>}
        {authError && <p className="auth-error">{authError}</p>}

        <form onSubmit={handleAuthSubmit}>
          {isRegister && (
            <>
              <input
                name="full_name"
                placeholder="Full Name"
                value={form.full_name}
                onChange={handleChange}
                required
              />
              <input
                name="phone"
                type="tel"
                placeholder="Phone Number"
                value={form.phone}
                onChange={handleChange}
              />
              <select
                name="customer_type"
                value={form.customer_type}
                onChange={handleChange}
              >
                <option value="retail">Retail Customer</option>
                <option value="wholesale">Wholesale Customer</option>
              </select>
            </>
          )}

          <input
            name="email"
            type="email"
            placeholder="Email Address"
            value={form.email}
            onChange={handleChange}
            required
          />

          <input
            name="password"
            type="password"
            placeholder="Password"
            value={form.password}
            onChange={handleChange}
            required
          />

          <button className="auth-submit" disabled={authLoading}>
            {authLoading ? 'Please wait...' : isRegister ? 'Create Account' : 'Login'}
          </button>
        </form>

        {!isAdminLogin && (
          <p className="auth-switch">
            {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
            <a
              href={isRegister ? '/login' : '/register'}
              onClick={(e) => handleNav(e, isRegister ? '/login' : '/register')}
            >
              {isRegister ? 'Login' : 'Register'}
            </a>
          </p>
        )}

        {isAdminLogin && (
          <p className="auth-switch">
            <a href="/" onClick={(e) => handleNav(e, '/')}>
              Return to Amaks website
            </a>
          </p>
        )}

        {!isAdminLogin && (
          <p className="admin-link">
            <a href="/admin/login" onClick={(e) => handleNav(e, '/admin/login')}>
              Administrator? Login here
            </a>
          </p>
        )}
      </div>
    </div>
  );
}
