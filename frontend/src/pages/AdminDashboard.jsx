import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../api/client';
import { formatNaira } from '../utils/pricing';
import {
  getFallbackProductImage,
  resolveProductImage
} from '../utils/productImage';
import { getStoredToken } from '../utils/storage';

const EMPTY_PRODUCT = {
  category_id: '',
  name: '',
  description: '',
  brand: '',
  size: '',
  retail_price: '',
  wholesale_price: '',
  stock_quantity: '',
  image_url: ''
};

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview' },
  { id: 'products', label: 'Products' },
  { id: 'orders', label: 'Orders' },
  { id: 'customers', label: 'Customers' },
  { id: 'categories', label: 'Categories' }
];

const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled'
];

const PAYMENT_LABELS = {
  bank_transfer: 'Bank Transfer',
  card: 'Card',
  pay_on_delivery: 'Pay on Delivery'
};

export default function AdminDashboard({ user, onLogout, onNavigate }) {
  const isAdmin = user?.role === 'admin';

  const [activeTab, setActiveTab] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [dashboardStats, setDashboardStats] = useState({
    total_products: 0,
    total_customers: 0,
    total_orders: 0,
    total_sales: 0
  });
  const [categories, setCategories] = useState([]);
  const [newCategory, setNewCategory] = useState({ name: '', description: '' });
  const [categoryMessage, setCategoryMessage] = useState({ type: '', text: '' });

  const [adminProducts, setAdminProducts] = useState([]);
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('all');
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productMessage, setProductMessage] = useState({ type: '', text: '' });
  const [productLoading, setProductLoading] = useState(isAdmin);

  const [adminOrders, setAdminOrders] = useState([]);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [orderLoading, setOrderLoading] = useState(isAdmin);
  const [orderMessage, setOrderMessage] = useState({ type: '', text: '' });

  const [adminCustomers, setAdminCustomers] = useState([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerFilter, setCustomerFilter] = useState('all');
  const [customerLoading, setCustomerLoading] = useState(isAdmin);
  const [customerMessage, setCustomerMessage] = useState({ type: '', text: '' });

  const refreshStats = useCallback(async () => {
    const token = getStoredToken();
    try {
      const data = await apiRequest('/stats', { token });
      if (data.stats) {
        setDashboardStats(data.stats);
      }
    } catch {
      // Retain existing stats on transient error
    }
  }, []);

  const refreshCategories = useCallback(async () => {
    try {
      const data = await apiRequest('/categories');
      setCategories(data.categories || []);
    } catch {
      // Ignore transient error
    }
  }, []);

  const refreshProducts = useCallback(async () => {
    try {
      const data = await apiRequest('/products');
      setAdminProducts(data.products || []);
    } catch {
      setProductMessage({ type: 'error', text: 'Could not load products.' });
    } finally {
      setProductLoading(false);
    }
  }, []);

  const refreshOrders = useCallback(async () => {
    const token = getStoredToken();
    try {
      const data = await apiRequest('/orders', { token });
      const nextOrders = data.orders || [];
      setAdminOrders(nextOrders);
      setSelectedOrder((prev) =>
        prev ? nextOrders.find((o) => o.id === prev.id) || null : null
      );
    } catch (err) {
      setOrderMessage({
        type: 'error',
        text: err.status ? err.message : 'Could not connect to the server.'
      });
    } finally {
      setOrderLoading(false);
    }
  }, []);

  const refreshCustomers = useCallback(async () => {
    const token = getStoredToken();
    try {
      const data = await apiRequest('/customers', { token });
      setAdminCustomers(data.customers || []);
    } catch (err) {
      setCustomerMessage({
        type: 'error',
        text: err.status ? err.message : 'Could not connect to the server.'
      });
    } finally {
      setCustomerLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAdmin) return;

    const token = getStoredToken();
    let cancelled = false;

    Promise.allSettled([
      apiRequest('/categories'),
      apiRequest('/products'),
      apiRequest('/orders', { token }),
      apiRequest('/customers', { token }),
      apiRequest('/stats', { token })
    ]).then(([catRes, prodRes, orderRes, custRes, statsRes]) => {
      if (cancelled) return;

      if (catRes.status === 'fulfilled') {
        setCategories(catRes.value.categories || []);
      }

      if (prodRes.status === 'fulfilled') {
        setAdminProducts(prodRes.value.products || []);
      } else {
        setProductMessage({ type: 'error', text: 'Could not load products.' });
      }
      setProductLoading(false);

      if (orderRes.status === 'fulfilled') {
        setAdminOrders(orderRes.value.orders || []);
      } else {
        const err = orderRes.reason;
        setOrderMessage({
          type: 'error',
          text: err?.status ? err.message : 'Could not connect to the server.'
        });
      }
      setOrderLoading(false);

      if (custRes.status === 'fulfilled') {
        setAdminCustomers(custRes.value.customers || []);
      } else {
        const err = custRes.reason;
        setCustomerMessage({
          type: 'error',
          text: err?.status ? err.message : 'Could not connect to the server.'
        });
      }
      setCustomerLoading(false);

      if (statsRes.status === 'fulfilled' && statsRes.value.stats) {
        setDashboardStats(statsRes.value.stats);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  const handleNav = (e, to) => {
    e.preventDefault();
    onNavigate(to);
  };

  const openAddProductModal = () => {
    setEditingProduct(null);
    setProductForm(EMPTY_PRODUCT);
    setProductMessage({ type: '', text: '' });
    setProductModalOpen(true);
  };

  const handleEditProduct = (product) => {
    setEditingProduct(product.id);
    setProductForm({
      category_id: product.category_id || '',
      name: product.name || '',
      description: product.description || '',
      brand: product.brand || '',
      size: product.size || '',
      retail_price: product.retail_price || '',
      wholesale_price: product.wholesale_price || '',
      stock_quantity: product.stock_quantity ?? '',
      image_url: product.image_url || ''
    });
    setProductMessage({ type: '', text: '' });
    setProductModalOpen(true);
  };

  const handleProductSubmit = async (e) => {
    e.preventDefault();
    setProductMessage({ type: '', text: '' });

    const token = getStoredToken();
    const endpoint = editingProduct
      ? `/products/${editingProduct}`
      : '/products';

    try {
      const data = await apiRequest(endpoint, {
        method: editingProduct ? 'PUT' : 'POST',
        token,
        body: {
          ...productForm,
          category_id: Number(productForm.category_id),
          retail_price: Number(productForm.retail_price),
          wholesale_price: productForm.wholesale_price
            ? Number(productForm.wholesale_price)
            : null,
          stock_quantity: Number(productForm.stock_quantity || 0)
        }
      });

      setProductMessage({ type: 'success', text: data.message || 'Product saved.' });
      setProductForm(EMPTY_PRODUCT);
      setEditingProduct(null);
      setProductModalOpen(false);
      refreshProducts();
      refreshStats();
    } catch (err) {
      setProductMessage({
        type: 'error',
        text: err.status ? err.message : 'Unable to connect to the server.'
      });
    }
  };

  const handleDeleteProduct = async (id) => {
    if (!window.confirm('Remove this product from the storefront?')) return;

    const token = getStoredToken();
    try {
      const data = await apiRequest(`/products/${id}`, {
        method: 'DELETE',
        token
      });
      setProductMessage({ type: 'success', text: data.message || 'Product removed.' });
      refreshProducts();
      refreshStats();
    } catch {
      setProductMessage({ type: 'error', text: 'Unable to remove product.' });
    }
  };

  const handleCategorySubmit = async (e) => {
    e.preventDefault();
    setCategoryMessage({ type: '', text: '' });
    const token = getStoredToken();
    try {
      const data = await apiRequest('/categories', {
        method: 'POST',
        token,
        body: newCategory
      });
      setCategoryMessage({ type: 'success', text: data.message || 'Category created.' });
      setNewCategory({ name: '', description: '' });
      refreshCategories();
    } catch (err) {
      setCategoryMessage({
        type: 'error',
        text: err.status ? err.message : 'Could not create category.'
      });
    }
  };

  const updateOrderStatus = async (orderId, status) => {
    const token = getStoredToken();
    try {
      const data = await apiRequest(`/orders/${orderId}/status`, {
        method: 'PUT',
        token,
        body: { order_status: status }
      });
      setOrderMessage({ type: 'success', text: data.message || 'Order status updated.' });
      refreshOrders();
      refreshStats();
      if (status === 'cancelled') {
        refreshProducts();
      }
    } catch (err) {
      setOrderMessage({
        type: 'error',
        text: err.status ? err.message : 'Unable to update order.'
      });
    }
  };

  const updatePaymentStatus = async (orderId, paymentStatus) => {
    const token = getStoredToken();
    try {
      const data = await apiRequest(`/orders/${orderId}/payment`, {
        method: 'PUT',
        token,
        body: { payment_status: paymentStatus }
      });
      setOrderMessage({
        type: 'success',
        text: data.message || 'Payment status updated.'
      });
      refreshOrders();
    } catch (err) {
      setOrderMessage({
        type: 'error',
        text: err.status ? err.message : 'Unable to update payment status.'
      });
    }
  };

  const updateCustomerAccount = async (customerId, updates) => {
    const token = getStoredToken();
    setCustomerMessage({ type: '', text: '' });
    try {
      const data = await apiRequest(`/customers/${customerId}/wholesale`, {
        method: 'PUT',
        token,
        body: updates
      });
      setCustomerMessage({
        type: 'success',
        text: data.message || 'Customer account updated.'
      });
      refreshCustomers();
    } catch (err) {
      setCustomerMessage({
        type: 'error',
        text: err.status ? err.message : 'Unable to update customer account.'
      });
    }
  };

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return adminProducts.filter((product) => {
      const matchesCat =
        productCategoryFilter === 'all' ||
        String(product.category_id) === productCategoryFilter;
      const matchesSearch =
        !q ||
        product.name?.toLowerCase().includes(q) ||
        product.brand?.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [adminProducts, productCategoryFilter, productSearch]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return adminOrders.filter((order) => {
      const matchesStatus =
        orderFilter === 'all' || order.order_status === orderFilter;
      const matchesSearch =
        !q ||
        String(order.id).includes(q) ||
        order.full_name?.toLowerCase().includes(q) ||
        order.email?.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [adminOrders, orderFilter, orderSearch]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    return adminCustomers.filter((customer) => {
      const matchesFilter =
        customerFilter === 'all' ||
        (customerFilter === 'retail' && customer.customer_type === 'retail') ||
        (customerFilter === 'wholesale' &&
          customer.customer_type === 'wholesale') ||
        (customerFilter === 'pending_wholesale' &&
          customer.customer_type === 'wholesale' &&
          !customer.wholesale_approved);
      const matchesSearch =
        !q ||
        customer.full_name?.toLowerCase().includes(q) ||
        customer.email?.toLowerCase().includes(q) ||
        customer.phone?.toLowerCase().includes(q);
      return matchesFilter && matchesSearch;
    });
  }, [adminCustomers, customerFilter, customerSearch]);

  const pendingOrdersCount = adminOrders.filter(
    (o) => o.order_status === 'pending'
  ).length;
  const pendingWholesale = adminCustomers.filter(
    (c) => c.customer_type === 'wholesale' && !c.wholesale_approved
  );
  const lowStockProducts = adminProducts.filter(
    (p) => Number(p.stock_quantity) <= 10
  );

  if (!isAdmin) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <a href="/" className="auth-brand" onClick={(e) => handleNav(e, '/')}>
            AMAKS <span>PERFUMERY</span>
          </a>
          <h2>Administration</h2>
          <p>Sign in with an administrator account to continue.</p>
          <a
            className="auth-submit"
            href="/admin/login"
            onClick={(e) => handleNav(e, '/admin/login')}
          >
            Sign In
          </a>
        </div>
      </div>
    );
  }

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
          <div className="logo">
            AMAKS <span>ADMIN</span>
          </div>
          <button
            type="button"
            className="admin-sidebar-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            ✕
          </button>
        </div>

        <nav className="admin-nav" aria-label="Admin sections">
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
              {item.id === 'orders' && pendingOrdersCount > 0 && (
                <span className="admin-nav-badge">{pendingOrdersCount}</span>
              )}
              {item.id === 'customers' && pendingWholesale.length > 0 && (
                <span className="admin-nav-badge">{pendingWholesale.length}</span>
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
            target="_blank"
            rel="noreferrer"
          >
            Open Storefront ↗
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
            {(activeTab === 'overview' || activeTab === 'products') && (
              <button
                type="button"
                className="cart-btn"
                onClick={openAddProductModal}
              >
                + Add Product
              </button>
            )}
          </div>
        </header>

        <main className="admin-main">
          {activeTab === 'overview' && (
            <>
              <div className="admin-kpi-grid">
                <div className="admin-kpi-card">
                  <span>Revenue</span>
                  <strong>{formatNaira(dashboardStats.total_sales)}</strong>
                  <small>Excludes cancelled orders</small>
                </div>
                <div className="admin-kpi-card">
                  <span>Total Orders</span>
                  <strong>{dashboardStats.total_orders}</strong>
                  <small>{pendingOrdersCount} pending review</small>
                </div>
                <div className="admin-kpi-card">
                  <span>Active Products</span>
                  <strong>{dashboardStats.total_products}</strong>
                  <small>{lowStockProducts.length} low stock</small>
                </div>
                <div className="admin-kpi-card">
                  <span>Customers</span>
                  <strong>{dashboardStats.total_customers}</strong>
                  <small>{pendingWholesale.length} wholesale pending</small>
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

                  {adminOrders.length === 0 ? (
                    <p className="admin-empty-text">No orders placed yet.</p>
                  ) : (
                    <div className="admin-table-wrap">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Order</th>
                            <th>Customer</th>
                            <th>Total</th>
                            <th>Payment</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {adminOrders.slice(0, 6).map((order) => (
                            <tr
                              key={order.id}
                              className="admin-table-row-click"
                              onClick={() => {
                                setSelectedOrder(order);
                                setActiveTab('orders');
                              }}
                            >
                              <td><strong>#{order.id}</strong></td>
                              <td>{order.full_name}</td>
                              <td>{formatNaira(order.total_amount)}</td>
                              <td>
                                <span className="admin-pill">
                                  {order.payment_status || 'pending'}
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
                      <h2>Wholesale Requests</h2>
                      <button
                        type="button"
                        className="admin-link-btn"
                        onClick={() => {
                          setCustomerFilter('pending_wholesale');
                          setActiveTab('customers');
                        }}
                      >
                        Manage →
                      </button>
                    </div>
                    {pendingWholesale.length === 0 ? (
                      <p className="admin-empty-text">No pending approvals.</p>
                    ) : (
                      <div className="admin-compact-list">
                        {pendingWholesale.slice(0, 4).map((cust) => (
                          <div className="admin-compact-item" key={cust.id}>
                            <div>
                              <strong>{cust.full_name}</strong>
                              <span>{cust.email}</span>
                            </div>
                            <button
                              type="button"
                              className="nav-pill-btn nav-pill-outline"
                              onClick={() =>
                                updateCustomerAccount(cust.id, {
                                  customer_type: 'wholesale',
                                  wholesale_approved: true
                                })
                              }
                            >
                              Approve
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  <section className="admin-panel">
                    <div className="admin-panel-head">
                      <h2>Low Stock Products</h2>
                      <button
                        type="button"
                        className="admin-link-btn"
                        onClick={() => setActiveTab('products')}
                      >
                        Inventory →
                      </button>
                    </div>
                    {lowStockProducts.length === 0 ? (
                      <p className="admin-empty-text">All products sufficiently stocked.</p>
                    ) : (
                      <div className="admin-compact-list">
                        {lowStockProducts.slice(0, 5).map((prod) => (
                          <div className="admin-compact-item" key={prod.id}>
                            <div>
                              <strong>{prod.name}</strong>
                              <span>{prod.category_name}</span>
                            </div>
                            <button
                              type="button"
                              className="admin-pill admin-pill-warn"
                              onClick={() => handleEditProduct(prod)}
                            >
                              {prod.stock_quantity} left
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              </div>
            </>
          )}

          {activeTab === 'products' && (
            <section className="admin-panel">
              <div className="admin-toolbar">
                <input
                  type="search"
                  className="admin-search-input"
                  placeholder="Search products or brands..."
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                />
                <select
                  className="admin-filter-select"
                  value={productCategoryFilter}
                  onChange={(e) => setProductCategoryFilter(e.target.value)}
                >
                  <option value="all">All Categories</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={String(cat.id)}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              {productMessage.text && (
                <p
                  className={
                    productMessage.type === 'error'
                      ? 'auth-error'
                      : 'auth-success'
                  }
                >
                  {productMessage.text}
                </p>
              )}

              {productLoading ? (
                <p className="admin-empty-text">Loading products...</p>
              ) : filteredProducts.length === 0 ? (
                <p className="admin-empty-text">No matching products found.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Category</th>
                        <th>Size</th>
                        <th>Retail</th>
                        <th>Wholesale</th>
                        <th>Stock</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredProducts.map((product) => (
                        <tr key={product.id}>
                          <td>
                            <div className="admin-table-product">
                              <div className="admin-table-thumb">
                                <img
                                  src={resolveProductImage(product)}
                                  alt={product.name}
                                  onError={(e) => {
                                    const fallback = getFallbackProductImage(product);
                                    if (e.currentTarget.src !== fallback) {
                                      e.currentTarget.src = fallback;
                                    }
                                  }}
                                />
                              </div>
                              <div>
                                <strong>{product.name}</strong>
                                <span>{product.brand || 'Amaks Perfumery'}</span>
                              </div>
                            </div>
                          </td>
                          <td>{product.category_name || product.category_id}</td>
                          <td>{product.size || '—'}</td>
                          <td>{formatNaira(product.retail_price)}</td>
                          <td>
                            {product.wholesale_price != null
                              ? formatNaira(product.wholesale_price)
                              : '—'}
                          </td>
                          <td>
                            <span
                              className={`admin-pill ${
                                Number(product.stock_quantity) <= 0
                                  ? 'admin-pill-warn'
                                  : Number(product.stock_quantity) <= 10
                                    ? 'admin-pill-plum'
                                    : 'admin-pill-ok'
                              }`}
                            >
                              {product.stock_quantity}
                            </span>
                          </td>
                          <td>
                            <div className="admin-table-actions">
                              <button
                                type="button"
                                className="admin-action-btn"
                                onClick={() => handleEditProduct(product)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="admin-action-btn danger"
                                onClick={() => handleDeleteProduct(product.id)}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {activeTab === 'orders' && (
            <section className="admin-panel">
              <div className="admin-toolbar">
                <input
                  type="search"
                  className="admin-search-input"
                  placeholder="Search by order #, customer, or email..."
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

              {orderMessage.text && (
                <p
                  className={
                    orderMessage.type === 'error' ? 'auth-error' : 'auth-success'
                  }
                >
                  {orderMessage.text}
                </p>
              )}

              {orderLoading ? (
                <p className="admin-empty-text">Loading orders...</p>
              ) : filteredOrders.length === 0 ? (
                <p className="admin-empty-text">No orders match this filter.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Customer</th>
                        <th>Date</th>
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
                            <div className="admin-table-cell-stack">
                              <strong>{order.full_name}</strong>
                              <span>{order.customer_phone || order.phone || order.email}</span>
                            </div>
                          </td>
                          <td>{new Date(order.created_at).toLocaleDateString()}</td>
                          <td><strong>{formatNaira(order.total_amount)}</strong></td>
                          <td>
                            <div className="admin-table-cell-stack">
                              <select
                                className="admin-inline-select"
                                value={order.payment_status || 'pending'}
                                onChange={(e) =>
                                  updatePaymentStatus(order.id, e.target.value)
                                }
                              >
                                <option value="pending">Pending</option>
                                <option value="awaiting_verification">
                                  Awaiting Verification
                                </option>
                                <option value="paid">Paid</option>
                                <option value="pay_on_delivery">Pay on Delivery</option>
                                <option value="refunded">Refunded</option>
                              </select>
                              <span>
                                {PAYMENT_LABELS[order.payment_method] || 'Bank Transfer'}
                                {order.payment_last4 ? ` •••• ${order.payment_last4}` : ''}
                              </span>
                            </div>
                          </td>
                          <td>
                            <select
                              className="admin-inline-select"
                              value={order.order_status}
                              onChange={(e) =>
                                updateOrderStatus(order.id, e.target.value)
                              }
                            >
                              {ORDER_STATUSES.map((status) => (
                                <option key={status} value={status}>
                                  {status}
                                </option>
                              ))}
                            </select>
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

          {activeTab === 'customers' && (
            <section className="admin-panel">
              <div className="admin-toolbar">
                <input
                  type="search"
                  className="admin-search-input"
                  placeholder="Search by name, email, or phone..."
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                />
                <select
                  className="admin-filter-select"
                  value={customerFilter}
                  onChange={(e) => setCustomerFilter(e.target.value)}
                >
                  <option value="all">All Customers</option>
                  <option value="retail">Retail</option>
                  <option value="wholesale">Wholesale</option>
                  <option value="pending_wholesale">Pending Wholesale</option>
                </select>
              </div>

              {customerMessage.text && (
                <p
                  className={
                    customerMessage.type === 'error'
                      ? 'auth-error'
                      : 'auth-success'
                  }
                >
                  {customerMessage.text}
                </p>
              )}

              {customerLoading ? (
                <p className="admin-empty-text">Loading customers...</p>
              ) : filteredCustomers.length === 0 ? (
                <p className="admin-empty-text">No customers found.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Customer</th>
                        <th>Phone</th>
                        <th>Type</th>
                        <th>Wholesale</th>
                        <th>Orders</th>
                        <th>Spent</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredCustomers.map((customer) => (
                        <tr key={customer.id}>
                          <td>
                            <div className="admin-table-cell-stack">
                              <strong>{customer.full_name}</strong>
                              <span>{customer.email}</span>
                            </div>
                          </td>
                          <td>{customer.phone || '—'}</td>
                          <td>
                            <span className="admin-pill">
                              {customer.customer_type}
                            </span>
                          </td>
                          <td>
                            <span
                              className={`admin-pill ${
                                customer.wholesale_approved
                                  ? 'admin-pill-ok'
                                  : 'admin-pill-plum'
                              }`}
                            >
                              {customer.customer_type === 'wholesale'
                                ? customer.wholesale_approved
                                  ? 'Approved'
                                  : 'Pending'
                                : '—'}
                            </span>
                          </td>
                          <td>{customer.order_count || 0}</td>
                          <td>{formatNaira(customer.total_spent || 0)}</td>
                          <td>
                            <div className="admin-table-actions">
                              {customer.customer_type === 'wholesale' ? (
                                <>
                                  <button
                                    type="button"
                                    className="admin-action-btn"
                                    onClick={() =>
                                      updateCustomerAccount(customer.id, {
                                        customer_type: 'wholesale',
                                        wholesale_approved:
                                          !customer.wholesale_approved
                                      })
                                    }
                                  >
                                    {customer.wholesale_approved
                                      ? 'Revoke'
                                      : 'Approve'}
                                  </button>
                                  <button
                                    type="button"
                                    className="admin-action-btn"
                                    onClick={() =>
                                      updateCustomerAccount(customer.id, {
                                        customer_type: 'retail',
                                        wholesale_approved: false
                                      })
                                    }
                                  >
                                    Set Retail
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  className="admin-action-btn"
                                  onClick={() =>
                                    updateCustomerAccount(customer.id, {
                                      customer_type: 'wholesale',
                                      wholesale_approved: true
                                    })
                                  }
                                >
                                  Make Wholesale
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {activeTab === 'categories' && (
            <div className="admin-categories-grid">
              <section className="admin-panel">
                <div className="admin-panel-head">
                  <h2>Product Categories ({categories.length})</h2>
                </div>
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Name</th>
                        <th>Description</th>
                      </tr>
                    </thead>
                    <tbody>
                      {categories.map((cat) => (
                        <tr key={cat.id}>
                          <td>{cat.id}</td>
                          <td><strong>{cat.name}</strong></td>
                          <td>{cat.description || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="admin-panel">
                <h2>Add Category</h2>
                {categoryMessage.text && (
                  <p
                    className={
                      categoryMessage.type === 'error'
                        ? 'auth-error'
                        : 'auth-success'
                    }
                  >
                    {categoryMessage.text}
                  </p>
                )}
                <form
                  onSubmit={handleCategorySubmit}
                  className="admin-category-form"
                >
                  <div className="checkout-field">
                    <label htmlFor="newCategoryName">Category Name</label>
                    <input
                      id="newCategoryName"
                      required
                      value={newCategory.name}
                      onChange={(e) =>
                        setNewCategory({ ...newCategory, name: e.target.value })
                      }
                      placeholder="e.g. Oud Collection"
                    />
                  </div>
                  <div className="checkout-field">
                    <label htmlFor="newCategoryDesc">Description</label>
                    <textarea
                      id="newCategoryDesc"
                      value={newCategory.description}
                      onChange={(e) =>
                        setNewCategory({
                          ...newCategory,
                          description: e.target.value
                        })
                      }
                      placeholder="Short category summary"
                    />
                  </div>
                  <button type="submit" className="auth-submit">
                    Add Category
                  </button>
                </form>
              </section>
            </div>
          )}
        </main>
      </div>

      {productModalOpen && (
        <div
          className="product-modal"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setProductModalOpen(false);
          }}
        >
          <div className="admin-modal-card">
            <div className="admin-modal-head">
              <h2>{editingProduct ? 'Edit Product' : 'Add New Product'}</h2>
              <button
                type="button"
                className="cart-close-btn"
                onClick={() => setProductModalOpen(false)}
                aria-label="Close product form"
              >
                ✕
              </button>
            </div>

            {productMessage.type === 'error' && productMessage.text && (
              <p className="auth-error">{productMessage.text}</p>
            )}

            <form onSubmit={handleProductSubmit} className="admin-modal-form">
              <div className="checkout-field">
                <label htmlFor="prodName">Product Name</label>
                <input
                  id="prodName"
                  required
                  value={productForm.name}
                  onChange={(e) =>
                    setProductForm({ ...productForm, name: e.target.value })
                  }
                  placeholder="Velvet Rose Eau de Parfum"
                />
              </div>

              <div className="checkout-field">
                <label htmlFor="prodCategory">Category</label>
                <select
                  id="prodCategory"
                  required
                  value={productForm.category_id}
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      category_id: e.target.value
                    })
                  }
                >
                  <option value="">Select category</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="checkout-field">
                <label htmlFor="prodBrand">Brand</label>
                <input
                  id="prodBrand"
                  value={productForm.brand}
                  onChange={(e) =>
                    setProductForm({ ...productForm, brand: e.target.value })
                  }
                  placeholder="Amaks Signature"
                />
              </div>

              <div className="checkout-field">
                <label htmlFor="prodSize">Size</label>
                <input
                  id="prodSize"
                  value={productForm.size}
                  onChange={(e) =>
                    setProductForm({ ...productForm, size: e.target.value })
                  }
                  placeholder="100ml"
                />
              </div>

              <div className="checkout-field">
                <label htmlFor="prodRetail">Retail Price (₦)</label>
                <input
                  id="prodRetail"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={productForm.retail_price}
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      retail_price: e.target.value
                    })
                  }
                />
              </div>

              <div className="checkout-field">
                <label htmlFor="prodWholesale">Wholesale Price (₦)</label>
                <input
                  id="prodWholesale"
                  type="number"
                  min="0"
                  step="0.01"
                  value={productForm.wholesale_price}
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      wholesale_price: e.target.value
                    })
                  }
                />
              </div>

              <div className="checkout-field">
                <label htmlFor="prodStock">Stock Quantity</label>
                <input
                  id="prodStock"
                  type="number"
                  min="0"
                  value={productForm.stock_quantity}
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      stock_quantity: e.target.value
                    })
                  }
                />
              </div>

              <div className="checkout-field">
                <label htmlFor="prodImage">Image URL</label>
                <input
                  id="prodImage"
                  value={productForm.image_url}
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      image_url: e.target.value
                    })
                  }
                  placeholder="https://..."
                />
              </div>

              <div className="checkout-field admin-form-full">
                <label htmlFor="prodDescription">Description</label>
                <textarea
                  id="prodDescription"
                  value={productForm.description}
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      description: e.target.value
                    })
                  }
                  placeholder="Fragrance notes and description"
                />
              </div>

              <div className="admin-modal-actions admin-form-full">
                <button
                  type="button"
                  className="nav-pill-btn nav-pill-outline"
                  onClick={() => setProductModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="cart-btn">
                  {editingProduct ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
                <span>Customer</span>
                <strong>{selectedOrder.full_name}</strong>
              </div>
              <div>
                <span>Email</span>
                <strong>{selectedOrder.email}</strong>
              </div>
              <div>
                <span>Phone</span>
                <strong>
                  {selectedOrder.customer_phone || selectedOrder.phone || '—'}
                </strong>
              </div>
              <div>
                <span>Delivery Address</span>
                <strong>{selectedOrder.delivery_address}</strong>
              </div>
              <div>
                <span>Payment Method</span>
                <strong>
                  {PAYMENT_LABELS[selectedOrder.payment_method] || 'Bank Transfer'}
                  {selectedOrder.payment_last4
                    ? ` (•••• ${selectedOrder.payment_last4})`
                    : ''}
                </strong>
              </div>
              <div>
                <span>Payer Name</span>
                <strong>{selectedOrder.payer_name || selectedOrder.full_name}</strong>
              </div>
              {selectedOrder.payment_reference && (
                <div>
                  <span>Reference</span>
                  <strong>{selectedOrder.payment_reference}</strong>
                </div>
              )}
              <div>
                <span>Order Total</span>
                <strong>{formatNaira(selectedOrder.total_amount)}</strong>
              </div>
            </div>

            {Array.isArray(selectedOrder.items) && selectedOrder.items.length > 0 && (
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

            <div className="admin-order-controls">
              <div className="checkout-field">
                <label>Order Status</label>
                <select
                  value={selectedOrder.order_status}
                  onChange={(e) =>
                    updateOrderStatus(selectedOrder.id, e.target.value)
                  }
                >
                  {ORDER_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>

              <div className="checkout-field">
                <label>Payment Status</label>
                <select
                  value={selectedOrder.payment_status || 'pending'}
                  onChange={(e) =>
                    updatePaymentStatus(selectedOrder.id, e.target.value)
                  }
                >
                  <option value="pending">Pending</option>
                  <option value="awaiting_verification">
                    Awaiting Verification
                  </option>
                  <option value="paid">Paid</option>
                  <option value="pay_on_delivery">Pay on Delivery</option>
                  <option value="refunded">Refunded</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
