import { useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../api/client';
import { formatNaira } from '../utils/pricing';
import { getStoredToken } from '../utils/storage';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview' },
  { id: 'orders', label: 'Orders' },
  { id: 'payment', label: 'Payment & Delivery' },
  { id: 'account', label: 'Account' }
];

const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled'
];

const PAYMENT_METHOD_LABELS = {
  bank_transfer: 'Bank Transfer',
  card: 'Debit / Credit Card',
  pay_on_delivery: 'Pay on Delivery'
};

const PAYMENT_STATUS_LABELS = {
  paid: 'Paid',
  awaiting_verification: 'Awaiting Verification',
  pending: 'Pending',
  pay_on_delivery: 'Pay on Delivery',
  refunded: 'Refunded'
};

export default function CustomerDashboard({
  user,
  onLogout,
  onNavigate,
  onUserUpdate
}) {
  const [activeTab, setActiveTab] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [myOrders, setMyOrders] = useState([]);
  const [myOrdersLoading, setMyOrdersLoading] = useState(
    () => Boolean(user && user.role !== 'admin' && getStoredToken())
  );
  const [myOrdersError, setMyOrdersError] = useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState(null);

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

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return myOrders.filter((order) => {
      const matchesStatus =
        orderFilter === 'all' || order.order_status === orderFilter;
      const matchesSearch =
        !q ||
        String(order.id).includes(q) ||
        order.delivery_address?.toLowerCase().includes(q) ||
        order.items?.some((item) =>
          item.product_name?.toLowerCase().includes(q)
        );
      return matchesStatus && matchesSearch;
    });
  }, [myOrders, orderFilter, orderSearch]);

  if (!user) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <a href="/" className="auth-brand" onClick={(e) => handleNav(e, '/')}>
            AMAKS <span>PERFUMERY</span>
          </a>
          <h2>Sign In Required</h2>
          <p>Sign in to view your orders, payment details, and account status.</p>
          <a
            className="auth-submit"
            href="/login"
            onClick={(e) => handleNav(e, '/login')}
          >
            Sign In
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
          <h2>Customer Account</h2>
          <p>This area is reserved for retail and wholesale shoppers.</p>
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

  const activeOrdersCount = myOrders.filter(
    (order) =>
      order.order_status !== 'delivered' && order.order_status !== 'cancelled'
  ).length;

  const accountStatusText =
    user.customer_type === 'wholesale'
      ? user.wholesale_approved
        ? 'Approved'
        : 'Pending Approval'
      : 'Active';

  const activeTitle =
    NAV_ITEMS.find((item) => item.id === activeTab)?.label || 'Overview';

  return (
    <div className="admin-shell">
      {sidebarOpen && (
        <div
          className="admin-sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`admin-sidebar${sidebarOpen ? ' open' : ''}`}>
        <div className="admin-sidebar-top">
          <a href="/" className="logo" onClick={(e) => handleNav(e, '/')}>
            AMAKS <span>PERFUMERY</span>
          </a>
          <button
            type="button"
            className="admin-sidebar-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            ✕
          </button>
        </div>

        <nav className="admin-nav" aria-label="Account sections">
          {NAV_ITEMS.map((item) => (
            <button
              type="button"
              key={item.id}
              className={`admin-nav-item${activeTab === item.id ? ' active' : ''}`}
              onClick={() => {
                setActiveTab(item.id);
                setSidebarOpen(false);
              }}
            >
              <span>{item.label}</span>
              {item.id === 'orders' && activeOrdersCount > 0 && (
                <span className="admin-nav-badge">{activeOrdersCount}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="admin-sidebar-footer">
          <div className="admin-user-chip">
            <strong>{user.full_name}</strong>
            <span>{user.email}</span>
          </div>

          <a
            className="admin-side-link"
            href="/"
            onClick={(e) => handleNav(e, '/')}
          >
            Browse Storefront
          </a>

          <button
            type="button"
            className="admin-logout-btn"
            onClick={onLogout}
          >
            Sign Out
          </button>
        </div>
      </aside>

      <div className="admin-workspace">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              type="button"
              className="admin-menu-toggle"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              ☰
            </button>
            <h1>{activeTitle}</h1>
          </div>

          <div className="admin-topbar-actions">
            <a
              className="cart-btn"
              href="/"
              onClick={(e) => handleNav(e, '/')}
            >
              Shop Collection
            </a>
          </div>
        </header>

        <main className="admin-main">
          {activeTab === 'overview' && (
            <>
              <div className="admin-kpi-grid">
                <div className="admin-kpi-card">
                  <span>Total Purchases</span>
                  <strong>{formatNaira(totalSpent)}</strong>
                  <small>Excludes cancelled orders</small>
                </div>
                <div className="admin-kpi-card">
                  <span>My Orders</span>
                  <strong>{myOrders.length}</strong>
                  <small>{activeOrdersCount} in progress</small>
                </div>
                <div className="admin-kpi-card">
                  <span>Account Type</span>
                  <strong className="customer-cap-value">
                    {user.customer_type === 'wholesale' ? 'Wholesale' : 'Retail'}
                  </strong>
                  <small>Pricing tier</small>
                </div>
                <div className="admin-kpi-card">
                  <span>Account Status</span>
                  <strong>{accountStatusText}</strong>
                  <small>Membership status</small>
                </div>
              </div>

              <div className="admin-overview-grid">
                <section className="admin-panel">
                  <div className="admin-panel-head">
                    <h2>Recent Orders</h2>
                    <button
                      type="button"
                      className="admin-link-btn"
                      onClick={() => setActiveTab('orders')}
                    >
                      View all →
                    </button>
                  </div>

                  {myOrdersError && <p className="auth-error">{myOrdersError}</p>}

                  {myOrdersLoading ? (
                    <p className="admin-empty-text">Loading your orders...</p>
                  ) : myOrders.length === 0 ? (
                    <p className="admin-empty-text">
                      No orders placed yet.{' '}
                      <a href="/" onClick={(e) => handleNav(e, '/')}>
                        Browse fragrances
                      </a>
                    </p>
                  ) : (
                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Order</th>
                            <th>Date</th>
                            <th>Total</th>
                            <th>Payment</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {myOrders.slice(0, 6).map((order) => (
                            <tr
                              key={order.id}
                              className="admin-table-row-click"
                              onClick={() => setSelectedOrder(order)}
                            >
                              <td><strong>#{order.id}</strong></td>
                              <td>
                                {new Date(order.created_at).toLocaleDateString()}
                              </td>
                              <td>{formatNaira(order.total_amount)}</td>
                              <td>
                                <span className="admin-pill">
                                  {PAYMENT_STATUS_LABELS[order.payment_status] ||
                                    order.payment_status ||
                                    'Pending'}
                                </span>
                              </td>
                              <td>
                                <span className="admin-pill admin-pill-plum">
                                  {order.order_status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                <div className="admin-side-panels">
                  <section className="admin-panel">
                    <div className="admin-panel-head">
                      <h2>Payment &amp; Delivery</h2>
                      <button
                        type="button"
                        className="admin-link-btn"
                        onClick={() => setActiveTab('payment')}
                      >
                        Edit →
                      </button>
                    </div>

                    <div className="admin-compact-list">
                      <div className="admin-compact-item">
                        <div>
                          <span>Preferred Payment</span>
                          <strong>
                            {PAYMENT_METHOD_LABELS[
                              user.preferred_payment_method || 'bank_transfer'
                            ] || 'Bank Transfer'}
                          </strong>
                        </div>
                      </div>
                      <div className="admin-compact-item">
                        <div>
                          <span>Saved Card</span>
                          <strong>
                            {user.card_last4
                              ? `${user.card_brand || 'Card'} •••• ${user.card_last4}`
                              : 'No card saved'}
                          </strong>
                        </div>
                      </div>
                      <div className="admin-compact-item">
                        <div>
                          <span>Phone</span>
                          <strong>{user.phone || 'Not provided'}</strong>
                        </div>
                      </div>
                      <div className="admin-compact-item">
                        <div>
                          <span>Default Address</span>
                          <strong>
                            {user.default_delivery_address || 'Not provided'}
                          </strong>
                        </div>
                      </div>
                    </div>
                  </section>
                </div>
              </div>
            </>
          )}

          {activeTab === 'orders' && (
            <section className="admin-panel">
              <div className="admin-toolbar">
                <input
                  type="search"
                  className="admin-search-input"
                  placeholder="Search by order #, product, or address..."
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                />
                <div className="admin-filter-pills">
                  {['all', ...ORDER_STATUSES].map((status) => (
                    <button
                      type="button"
                      key={status}
                      className={`admin-filter-pill${
                        orderFilter === status ? ' active' : ''
                      }`}
                      onClick={() => setOrderFilter(status)}
                    >
                      {status === 'all' ? 'All' : status}
                    </button>
                  ))}
                </div>
              </div>

              {myOrdersError && <p className="auth-error">{myOrdersError}</p>}

              {myOrdersLoading ? (
                <p className="admin-empty-text">Loading your orders...</p>
              ) : filteredOrders.length === 0 ? (
                <p className="admin-empty-text">No orders match this filter.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Date</th>
                        <th>Items</th>
                        <th>Total</th>
                        <th>Payment</th>
                        <th>Fulfillment</th>
                        <th>Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredOrders.map((order) => (
                        <tr key={order.id}>
                          <td><strong>#{order.id}</strong></td>
                          <td>
                            {new Date(order.created_at).toLocaleDateString()}
                          </td>
                          <td>
                            {Array.isArray(order.items) && order.items.length > 0
                              ? `${order.items.length} ${
                                  order.items.length === 1 ? 'item' : 'items'
                                }`
                              : '—'}
                          </td>
                          <td><strong>{formatNaira(order.total_amount)}</strong></td>
                          <td>
                            <div className="admin-table-cell-stack">
                              <span className="admin-pill">
                                {PAYMENT_STATUS_LABELS[order.payment_status] ||
                                  order.payment_status ||
                                  'Pending'}
                              </span>
                              <span>
                                {PAYMENT_METHOD_LABELS[order.payment_method] ||
                                  'Bank Transfer'}
                                {order.payment_last4
                                  ? ` •••• ${order.payment_last4}`
                                  : ''}
                              </span>
                            </div>
                          </td>
                          <td>
                            <span className="admin-pill admin-pill-plum">
                              {order.order_status}
                            </span>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="admin-action-btn"
                              onClick={() => setSelectedOrder(order)}
                            >
                              View
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {activeTab === 'payment' && (
            <section className="admin-panel">
              <div className="admin-panel-head">
                <h2>Payment &amp; Delivery Information</h2>
              </div>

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
                className="customer-form-grid"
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

                <div className="checkout-field admin-form-full">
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

                <div className="admin-modal-actions admin-form-full">
                  <button
                    type="submit"
                    className="cart-btn"
                    disabled={profileSaving}
                  >
                    {profileSaving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </section>
          )}

          {activeTab === 'account' && (
            <section className="admin-panel">
              <div className="admin-panel-head">
                <h2>Account Details</h2>
                <button
                  type="button"
                  className="admin-link-btn"
                  onClick={() => setActiveTab('payment')}
                >
                  Update Payment &amp; Address →
                </button>
              </div>

              <div className="order-info-grid">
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
                  <strong>{user.phone || 'Not provided'}</strong>
                </div>
                <div>
                  <span>Account Type</span>
                  <strong>
                    {user.customer_type === 'wholesale' ? 'Wholesale' : 'Retail'}
                  </strong>
                </div>
                <div>
                  <span>Wholesale Status</span>
                  <strong>{accountStatusText}</strong>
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
                      : 'None'}
                  </strong>
                </div>
                <div>
                  <span>Default Address</span>
                  <strong>
                    {user.default_delivery_address || 'Not provided'}
                  </strong>
                </div>
              </div>
            </section>
          )}
        </main>
      </div>

      {selectedOrder && (
        <div
          className="product-modal"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedOrder(null);
          }}
        >
          <div className="admin-modal-card">
            <div className="admin-modal-head">
              <h2>Order #{selectedOrder.id}</h2>
              <button
                type="button"
                className="cart-close-btn"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close order details"
              >
                ✕
              </button>
            </div>

            <div className="order-info-grid">
              <div>
                <span>Date Placed</span>
                <strong>
                  {new Date(selectedOrder.created_at).toLocaleDateString()}
                </strong>
              </div>
              <div>
                <span>Fulfillment Status</span>
                <strong className="customer-cap-value">
                  {selectedOrder.order_status}
                </strong>
              </div>
              <div>
                <span>Payment Status</span>
                <strong>
                  {PAYMENT_STATUS_LABELS[selectedOrder.payment_status] ||
                    selectedOrder.payment_status ||
                    'Pending'}
                </strong>
              </div>
              <div>
                <span>Payment Method</span>
                <strong>
                  {PAYMENT_METHOD_LABELS[selectedOrder.payment_method] ||
                    'Bank Transfer'}
                  {selectedOrder.payment_last4
                    ? ` (•••• ${selectedOrder.payment_last4})`
                    : ''}
                </strong>
              </div>
              <div>
                <span>Payer Name</span>
                <strong>{selectedOrder.payer_name || user.full_name}</strong>
              </div>
              {selectedOrder.payment_reference && (
                <div>
                  <span>Reference</span>
                  <strong>{selectedOrder.payment_reference}</strong>
                </div>
              )}
              <div>
                <span>Contact Phone</span>
                <strong>
                  {selectedOrder.customer_phone || user.phone || 'Not provided'}
                </strong>
              </div>
              <div>
                <span>Delivery Address</span>
                <strong>{selectedOrder.delivery_address}</strong>
              </div>
              <div>
                <span>Order Total</span>
                <strong>{formatNaira(selectedOrder.total_amount)}</strong>
              </div>
            </div>

            {Array.isArray(selectedOrder.items) &&
              selectedOrder.items.length > 0 && (
                <div className="order-items-breakdown">
                  {selectedOrder.items.map((item, idx) => (
                    <div
                      className="order-item-line"
                      key={`${selectedOrder.id}-${idx}`}
                    >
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
        </div>
      )}
    </div>
  );
}
