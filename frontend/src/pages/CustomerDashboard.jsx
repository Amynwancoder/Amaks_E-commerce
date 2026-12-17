import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { formatNaira } from '../utils/pricing';
import { getStoredToken } from '../utils/storage';

const PAYMENT_METHOD_LABELS = {
  bank_transfer: 'Bank Transfer',
  card: 'Debit / Credit Card',
  pay_on_delivery: 'Pay on Delivery'
};

const PAYMENT_STATUS_LABELS = {
  paid: 'Paid',
  awaiting_verification: 'Awaiting Verification',
  pending: 'Pending Payment',
  pay_on_delivery: 'Pay on Delivery'
};

export default function CustomerDashboard({
  user,
  onLogout,
  onNavigate,
  onUserUpdate
}) {
  const [myOrders, setMyOrders] = useState([]);
  const [myOrdersLoading, setMyOrdersLoading] = useState(
    () => Boolean(user && user.role !== 'admin' && getStoredToken())
  );
  const [myOrdersError, setMyOrdersError] = useState('');

  const [paymentDraft, setPaymentDraft] = useState({});
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState({ type: '', text: '' });

  const paymentForm = {
    phone: paymentDraft.phone ?? user?.phone ?? '',
    default_delivery_address:
      paymentDraft.default_delivery_address ??
      user?.default_delivery_address ??
      '',
    preferred_payment_method:
      paymentDraft.preferred_payment_method ??
      user?.preferred_payment_method ??
      'bank_transfer',
    billing_name:
      paymentDraft.billing_name ??
      user?.billing_name ??
      user?.full_name ??
      '',
    card_brand: paymentDraft.card_brand ?? user?.card_brand ?? 'Visa',
    card_last4: paymentDraft.card_last4 ?? user?.card_last4 ?? ''
  };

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

  const handleSavePaymentProfile = async (e) => {
    e.preventDefault();
    setProfileMessage({ type: '', text: '' });

    const cleanLast4 = paymentForm.card_last4.trim();
    if (cleanLast4 && !/^\d{4}$/.test(cleanLast4)) {
      setProfileMessage({
        type: 'error',
        text: 'Card last 4 digits must be exactly 4 numbers.'
      });
      return;
    }

    const token = getStoredToken();
    if (!token) {
      setProfileMessage({
        type: 'error',
        text: 'Your session expired. Please log in again.'
      });
      return;
    }

    try {
      setProfileSaving(true);
      const data = await apiRequest('/auth/payment-profile', {
        method: 'PUT',
        token,
        body: {
          phone: paymentForm.phone.trim(),
          default_delivery_address: paymentForm.default_delivery_address.trim(),
          preferred_payment_method: paymentForm.preferred_payment_method,
          billing_name: paymentForm.billing_name.trim(),
          card_brand: cleanLast4 ? paymentForm.card_brand : '',
          card_last4: cleanLast4
        }
      });

      if (data.user && onUserUpdate) {
        onUserUpdate(data.user);
      }
      setPaymentDraft({});

      setProfileMessage({
        type: 'success',
        text: data.message || 'Payment & delivery information saved.'
      });
    } catch (err) {
      setProfileMessage({
        type: 'error',
        text: err.message || 'Could not save payment information.'
      });
    } finally {
      setProfileSaving(false);
    }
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
          <a href="/" className="auth-brand" onClick={(e) => handleNav(e, '/')}>
            AMAKS <span>PERFUMERY</span>
          </a>
          <h2>Customer Dashboard</h2>
          <p>
            This dashboard is reserved for retail and wholesale customers.
          </p>
          <a
            className="auth-submit"
            href="/"
            onClick={(e) => handleNav(e, '/')}
          >
            Return to Storefront
          </a>
        </div>
      </div>
    );
  }

  const totalSpent = myOrders
    .filter((order) => order.order_status !== 'cancelled')
    .reduce((sum, order) => sum + Number(order.total_amount || 0), 0);

  return (
    <div className="admin-page">
      <header className="admin-header">
        <div className="admin-header-inner">
          <a href="/" className="logo" onClick={(e) => handleNav(e, '/')}>
            AMAKS <span>PERFUMERY</span>
          </a>
          <div className="nav-actions">
            <a
              className="nav-pill-btn nav-pill-outline"
              href="/"
              onClick={(e) => handleNav(e, '/')}
            >
              Shop Collection
            </a>
            <button type="button" className="cart-btn" onClick={onLogout}>
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="admin-content">
        <div className="dashboard-header-row">
          <div>
            <p className="eyebrow">CUSTOMER DASHBOARD</p>
            <h1>Welcome, {user.full_name}</h1>
          </div>
          <a
            className="shop-btn"
            href="/"
            onClick={(e) => handleNav(e, '/')}
          >
            Browse Fragrances
          </a>
        </div>

        <div className="admin-grid">
          <div className="admin-card">
            <h3>Account Type</h3>
            <h2>{user.customer_type === 'wholesale' ? 'Wholesale' : 'Retail'}</h2>
          </div>

          <div className="admin-card">
            <h3>Account Status</h3>
            <h2>
              {user.customer_type === 'wholesale'
                ? user.wholesale_approved
                  ? 'Approved'
                  : 'Pending'
                : 'Active'}
            </h2>
          </div>

          <div className="admin-card">
            <h3>My Orders</h3>
            <h2>{myOrders.length}</h2>
          </div>

          <div className="admin-card">
            <h3>Total Purchases</h3>
            <h2>{formatNaira(totalSpent)}</h2>
          </div>
        </div>

        <div className="dashboard-two-col">
          <section className="admin-card">
            <h2>Account Overview</h2>
            <div className="account-details-list">
              <div>
                <span>Full Name</span>
                <strong>{user.full_name}</strong>
              </div>
              <div>
                <span>Email Address</span>
                <strong>{user.email}</strong>
              </div>
              <div>
                <span>Phone Number</span>
                <strong>{user.phone || 'Not provided yet'}</strong>
              </div>
              <div>
                <span>Preferred Payment</span>
                <strong>
                  {PAYMENT_METHOD_LABELS[
                    user.preferred_payment_method || 'bank_transfer'
                  ] || 'Bank Transfer'}
                </strong>
              </div>
              <div>
                <span>Saved Card</span>
                <strong>
                  {user.card_last4
                    ? `${user.card_brand || 'Card'} •••• ${user.card_last4}`
                    : 'No card saved'}
                </strong>
              </div>
              <div>
                <span>Default Address</span>
                <strong>
                  {user.default_delivery_address || 'Not provided yet'}
                </strong>
              </div>
            </div>
          </section>

          <section className="admin-card">
            <h2>Payment &amp; Delivery Information</h2>
            <p className="dashboard-section-sub">
              Keep your checkout details up to date for faster ordering.
            </p>

            {profileMessage.text && (
              <p
                className={
                  profileMessage.type === 'success'
                    ? 'auth-success'
                    : 'auth-error'
                }
              >
                {profileMessage.text}
              </p>
            )}

            <form
              onSubmit={handleSavePaymentProfile}
              className="dashboard-payment-form"
            >
              <div className="checkout-field">
                <label htmlFor="profilePhone">Phone Number</label>
                <input
                  id="profilePhone"
                  type="tel"
                  value={paymentForm.phone}
                  onChange={(e) =>
                    setPaymentDraft((prev) => ({
                      ...prev,
                      phone: e.target.value
                    }))
                  }
                  placeholder="e.g. 0803 663 9924"
                />
              </div>

              <div className="checkout-field">
                <label htmlFor="profilePaymentMethod">
                  Preferred Payment Method
                </label>
                <select
                  id="profilePaymentMethod"
                  value={paymentForm.preferred_payment_method}
                  onChange={(e) =>
                    setPaymentDraft((prev) => ({
                      ...prev,
                      preferred_payment_method: e.target.value
                    }))
                  }
                >
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="card">Debit / Credit Card</option>
                  <option value="pay_on_delivery">Pay on Delivery</option>
                </select>
              </div>

              <div className="checkout-field">
                <label htmlFor="profileBillingName">
                  Billing / Account Holder Name
                </label>
                <input
                  id="profileBillingName"
                  type="text"
                  value={paymentForm.billing_name}
                  onChange={(e) =>
                    setPaymentDraft((prev) => ({
                      ...prev,
                      billing_name: e.target.value
                    }))
                  }
                  placeholder="Name used on bank transfer or card"
                />
              </div>

              <div className="checkout-row-two">
                <div className="checkout-field">
                  <label htmlFor="profileCardBrand">Card Network</label>
                  <select
                    id="profileCardBrand"
                    value={paymentForm.card_brand}
                    onChange={(e) =>
                      setPaymentDraft((prev) => ({
                        ...prev,
                        card_brand: e.target.value
                      }))
                    }
                  >
                    <option value="Visa">Visa</option>
                    <option value="Mastercard">Mastercard</option>
                    <option value="Verve">Verve</option>
                  </select>
                </div>

                <div className="checkout-field">
                  <label htmlFor="profileCardLast4">
                    Card Last 4 Digits (Optional)
                  </label>
                  <input
                    id="profileCardLast4"
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={paymentForm.card_last4}
                    onChange={(e) =>
                      setPaymentDraft((prev) => ({
                        ...prev,
                        card_last4: e.target.value.replace(/\D/g, '').slice(0, 4)
                      }))
                    }
                    placeholder="e.g. 4242"
                  />
                </div>
              </div>

              <div className="checkout-field">
                <label htmlFor="profileDeliveryAddress">
                  Default Delivery Address
                </label>
                <textarea
                  id="profileDeliveryAddress"
                  value={paymentForm.default_delivery_address}
                  onChange={(e) =>
                    setPaymentDraft((prev) => ({
                      ...prev,
                      default_delivery_address: e.target.value
                    }))
                  }
                  placeholder="Enter your default shipping address"
                />
              </div>

              <button
                type="submit"
                className="auth-submit"
                disabled={profileSaving}
              >
                {profileSaving ? 'Saving...' : 'Save Payment & Delivery Info'}
              </button>
            </form>
          </section>
        </div>

        <section className="admin-card dashboard-orders-section">
          <h2>My Orders ({myOrders.length})</h2>

          {myOrdersError && <p className="auth-error">{myOrdersError}</p>}

          {myOrdersLoading ? (
            <p>Loading your orders...</p>
          ) : myOrders.length === 0 ? (
            <p>
              You have not placed any orders yet.{' '}
              <a href="/" onClick={(e) => handleNav(e, '/')}>
                Explore our collection
              </a>
            </p>
          ) : (
            <div className="admin-product-list">
              {myOrders.map((order) => (
                <div className="order-history-card" key={order.id}>
                  <div className="order-history-head">
                    <div>
                      <h3>Order #{order.id}</h3>
                      <p className="order-date">
                        Placed on {new Date(order.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="order-badges">
                      <span className="order-status-badge">
                        {order.order_status}
                      </span>
                      <span className="payment-status-badge">
                        {PAYMENT_STATUS_LABELS[order.payment_status] ||
                          order.payment_status ||
                          'Pending'}
                      </span>
                    </div>
                  </div>

                  <div className="order-info-grid">
                    <div>
                      <span>Payment Method</span>
                      <strong>
                        {PAYMENT_METHOD_LABELS[order.payment_method] ||
                          'Bank Transfer'}
                        {order.payment_last4 ? ` (•••• ${order.payment_last4})` : ''}
                      </strong>
                    </div>
                    <div>
                      <span>Payer / Account Name</span>
                      <strong>{order.payer_name || user.full_name}</strong>
                    </div>
                    {order.payment_reference && (
                      <div>
                        <span>Payment Reference</span>
                        <strong>{order.payment_reference}</strong>
                      </div>
                    )}
                    <div>
                      <span>Contact Phone</span>
                      <strong>{order.customer_phone || user.phone || 'Not provided'}</strong>
                    </div>
                    <div>
                      <span>Delivery Address</span>
                      <strong>{order.delivery_address}</strong>
                    </div>
                    <div>
                      <span>Order Total</span>
                      <strong>{formatNaira(order.total_amount)}</strong>
                    </div>
                  </div>

                  {Array.isArray(order.items) && order.items.length > 0 && (
                    <div className="order-items-breakdown">
                      {order.items.map((item, idx) => (
                        <div className="order-item-line" key={`${order.id}-${idx}`}>
                          <span>
                            {item.product_name || `Product #${item.product_id}`} ×{' '}
                            {item.quantity}
                          </span>
                          <strong>{formatNaira(item.subtotal)}</strong>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
