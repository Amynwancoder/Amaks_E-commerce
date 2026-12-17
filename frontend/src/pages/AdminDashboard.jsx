import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { formatNaira } from '../utils/pricing';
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

export default function AdminDashboard({ user, onLogout, onNavigate }) {
  const isAdmin = user?.role === 'admin';

  const [activeTab, setActiveTab] = useState('products');
  const [dashboardStats, setDashboardStats] = useState({
    total_products: 0,
    total_customers: 0,
    total_orders: 0,
    total_sales: 0
  });
  const [categories, setCategories] = useState([]);
  const [newCategory, setNewCategory] = useState({ name: '', description: '' });
  const [categoryMessage, setCategoryMessage] = useState('');

  const [adminProducts, setAdminProducts] = useState([]);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productMessage, setProductMessage] = useState('');
  const [productLoading, setProductLoading] = useState(isAdmin);

  const [adminOrders, setAdminOrders] = useState([]);
  const [orderFilter, setOrderFilter] = useState('all');
  const [orderLoading, setOrderLoading] = useState(isAdmin);
  const [orderMessage, setOrderMessage] = useState('');

  const [adminCustomers, setAdminCustomers] = useState([]);
  const [customerLoading, setCustomerLoading] = useState(isAdmin);
  const [customerMessage, setCustomerMessage] = useState('');

  const refreshStats = useCallback(async () => {
    const token = getStoredToken();
    try {
      const data = await apiRequest('/stats', { token });
      if (data.stats) {
        setDashboardStats(data.stats);
      }
    } catch {
      // Non-fatal: dashboard cards retain current values
    }
  }, []);

  const refreshCategories = useCallback(async () => {
    try {
      const data = await apiRequest('/categories');
      setCategories(data.categories || []);
    } catch {
      // Ignore transient category fetch error
    }
  }, []);

  const refreshProducts = useCallback(async () => {
    try {
      const data = await apiRequest('/products');
      setAdminProducts(data.products || []);
    } catch {
      setProductMessage('Could not load products.');
    } finally {
      setProductLoading(false);
    }
  }, []);

  const refreshOrders = useCallback(async () => {
    const token = getStoredToken();
    try {
      const data = await apiRequest('/orders', { token });
      setAdminOrders(data.orders || []);
    } catch (err) {
      setOrderMessage(
        err.status ? err.message : 'Could not connect to the server.'
      );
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
      setCustomerMessage(
        err.status ? err.message : 'Could not connect to the server.'
      );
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
        setProductMessage('Could not load products.');
      }
      setProductLoading(false);

      if (orderRes.status === 'fulfilled') {
        setAdminOrders(orderRes.value.orders || []);
      } else {
        const err = orderRes.reason;
        setOrderMessage(
          err?.status ? err.message : 'Could not connect to the server.'
        );
      }
      setOrderLoading(false);

      if (custRes.status === 'fulfilled') {
        setAdminCustomers(custRes.value.customers || []);
      } else {
        const err = custRes.reason;
        setCustomerMessage(
          err?.status ? err.message : 'Could not connect to the server.'
        );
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

  const handleCategorySubmit = async (e) => {
    e.preventDefault();
    setCategoryMessage('');
    const token = getStoredToken();
    try {
      const data = await apiRequest('/categories', {
        method: 'POST',
        token,
        body: newCategory
      });
      setCategoryMessage(data.message || 'Category added.');
      setNewCategory({ name: '', description: '' });
      refreshCategories();
    } catch (err) {
      setCategoryMessage(err.status ? err.message : 'Could not create category.');
    }
  };

  const handleProductSubmit = async (e) => {
    e.preventDefault();
    setProductMessage('');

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

      setProductMessage(data.message);
      setProductForm(EMPTY_PRODUCT);
      setEditingProduct(null);
      refreshProducts();
      refreshStats();
    } catch (err) {
      setProductMessage(
        err.status ? err.message : 'Unable to connect to the server.'
      );
    }
  };

  const handleEditProduct = (product) => {
    setActiveTab('products');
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
    window.scrollTo(0, 0);
  };

  const handleDeleteProduct = async (id) => {
    if (!window.confirm('Are you sure you want to remove this product?')) return;

    const token = getStoredToken();
    try {
      const data = await apiRequest(`/products/${id}`, {
        method: 'DELETE',
        token
      });
      setProductMessage(data.message || 'Product removed.');
      refreshProducts();
      refreshStats();
    } catch {
      setProductMessage('Unable to remove product.');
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
      setOrderMessage(data.message || 'Order updated.');
      refreshOrders();
      refreshStats();
      if (status === 'cancelled') {
        refreshProducts();
      }
    } catch (err) {
      setOrderMessage(err.status ? err.message : 'Unable to update order.');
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
      setOrderMessage(data.message || 'Payment status updated.');
      refreshOrders();
    } catch (err) {
      setOrderMessage(
        err.status ? err.message : 'Unable to update payment status.'
      );
    }
  };

  const updateCustomerAccount = async (customerId, updates) => {
    const token = getStoredToken();
    setCustomerMessage('');
    try {
      const data = await apiRequest(`/customers/${customerId}/wholesale`, {
        method: 'PUT',
        token,
        body: updates
      });
      setCustomerMessage(data.message || 'Customer account updated.');
      refreshCustomers();
    } catch (err) {
      setCustomerMessage(
        err.status ? err.message : 'Unable to update customer account.'
      );
    }
  };

  if (!isAdmin) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <h2>Administrator Access Required</h2>
          <p>Please sign in with an administrator account.</p>
          <a
            className="auth-submit"
            href="/admin/login"
            onClick={(e) => handleNav(e, '/admin/login')}
          >
            Admin Login
          </a>
        </div>
      </div>
    );
  }

  const filteredOrders =
    orderFilter === 'all'
      ? adminOrders
      : adminOrders.filter((order) => order.order_status === orderFilter);

  return (
    <div className="admin-page">
      <header className="admin-header">
        <div className="admin-header-inner">
          <div className="logo">
            AMAKS <span>ADMINISTRATION</span>
          </div>
          <div className="nav-actions">
            <a
              className="nav-pill-btn nav-pill-outline"
              href="/"
              target="_blank"
              rel="noreferrer"
            >
              View Storefront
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
            <p className="eyebrow">ISOLATED ADMIN PORTAL</p>
            <h1>Welcome, {user.full_name}</h1>
          </div>
          <div className="admin-tabs">
            <button
              type="button"
              className={`admin-tab-btn${activeTab === 'products' ? ' active' : ''}`}
              onClick={() => setActiveTab('products')}
            >
              Products &amp; Categories ({adminProducts.length})
            </button>
            <button
              type="button"
              className={`admin-tab-btn${activeTab === 'orders' ? ' active' : ''}`}
              onClick={() => setActiveTab('orders')}
            >
              Orders &amp; Payments ({adminOrders.length})
            </button>
            <button
              type="button"
              className={`admin-tab-btn${activeTab === 'customers' ? ' active' : ''}`}
              onClick={() => setActiveTab('customers')}
            >
              Customers &amp; Wholesale ({adminCustomers.length})
            </button>
          </div>
        </div>

        <div className="admin-grid">
          <div className="admin-card">
            <h3>Total Products</h3>
            <h2>{dashboardStats.total_products}</h2>
          </div>

          <div className="admin-card">
            <h3>Registered Customers</h3>
            <h2>{dashboardStats.total_customers}</h2>
          </div>

          <div className="admin-card">
            <h3>Total Orders</h3>
            <h2>{dashboardStats.total_orders}</h2>
          </div>

          <div className="admin-card">
            <h3>Order Value</h3>
            <h2>{formatNaira(dashboardStats.total_sales)}</h2>
          </div>
        </div>

        {activeTab === 'products' && (
          <>
            <section className="admin-card">
              <h2>{editingProduct ? 'Edit Product' : 'Add New Product'}</h2>

              <form onSubmit={handleProductSubmit} className="product-form">
                <input
                  placeholder="Product Name"
                  required
                  value={productForm.name}
                  onChange={(e) =>
                    setProductForm({ ...productForm, name: e.target.value })
                  }
                />

                {categories.length > 0 ? (
                  <select
                    required
                    value={productForm.category_id}
                    onChange={(e) =>
                      setProductForm({
                        ...productForm,
                        category_id: e.target.value
                      })
                    }
                  >
                    <option value="">Select Category</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    placeholder="Category ID (1-6)"
                    type="number"
                    min="1"
                    required
                    value={productForm.category_id}
                    onChange={(e) =>
                      setProductForm({
                        ...productForm,
                        category_id: e.target.value
                      })
                    }
                  />
                )}

                <input
                  placeholder="Brand"
                  value={productForm.brand}
                  onChange={(e) =>
                    setProductForm({ ...productForm, brand: e.target.value })
                  }
                />

                <input
                  placeholder="Size (e.g. 100ml)"
                  value={productForm.size}
                  onChange={(e) =>
                    setProductForm({ ...productForm, size: e.target.value })
                  }
                />

                <input
                  placeholder="Retail Price (₦)"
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

                <input
                  placeholder="Wholesale Price (₦)"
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

                <input
                  placeholder="Stock Quantity"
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

                <input
                  placeholder="Product Image URL"
                  value={productForm.image_url}
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      image_url: e.target.value
                    })
                  }
                />

                <textarea
                  placeholder="Product Description"
                  value={productForm.description}
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      description: e.target.value
                    })
                  }
                />

                <button type="submit" className="auth-submit">
                  {editingProduct ? 'Update Product' : 'Add Product'}
                </button>

                {editingProduct && (
                  <button
                    type="button"
                    className="nav-pill-btn nav-pill-outline"
                    onClick={() => {
                      setEditingProduct(null);
                      setProductForm(EMPTY_PRODUCT);
                    }}
                  >
                    Cancel Edit
                  </button>
                )}
              </form>

              {productMessage && <p className="auth-success">{productMessage}</p>}
            </section>

            <section className="admin-card">
              <h2>Add Category</h2>
              <form onSubmit={handleCategorySubmit} className="product-form">
                <input
                  placeholder="Category Name"
                  required
                  value={newCategory.name}
                  onChange={(e) =>
                    setNewCategory({ ...newCategory, name: e.target.value })
                  }
                />
                <input
                  placeholder="Short Description"
                  value={newCategory.description}
                  onChange={(e) =>
                    setNewCategory({
                      ...newCategory,
                      description: e.target.value
                    })
                  }
                />
                <button type="submit" className="auth-submit">
                  Create Category
                </button>
              </form>
              {categoryMessage && <p className="auth-success">{categoryMessage}</p>}
            </section>

            <section className="admin-card">
              <h2>All Products ({adminProducts.length})</h2>

              {productLoading ? (
                <p>Loading products...</p>
              ) : adminProducts.length === 0 ? (
                <p>No products available yet.</p>
              ) : (
                <div className="admin-product-list">
                  {adminProducts.map((product) => (
                    <div className="admin-product" key={product.id}>
                      <div>
                        <h3>{product.name}</h3>
                        <p>
                          Category: {product.category_name || product.category_id} •
                          Size: {product.size || 'N/A'}
                        </p>
                        <p>
                          Retail: {formatNaira(product.retail_price)} • Wholesale:{' '}
                          {product.wholesale_price != null
                            ? formatNaira(product.wholesale_price)
                            : 'N/A'}
                        </p>
                        <p>Stock: {product.stock_quantity}</p>
                      </div>

                      <div className="admin-btn-group">
                        <button
                          type="button"
                          className="nav-pill-btn nav-pill-outline"
                          onClick={() => handleEditProduct(product)}
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className="cart-btn"
                          onClick={() => handleDeleteProduct(product.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {activeTab === 'orders' && (
          <section className="admin-card">
            <div className="dashboard-header-row">
              <h2>Customer Orders ({filteredOrders.length})</h2>
              <select
                className="admin-filter-select"
                value={orderFilter}
                onChange={(e) => setOrderFilter(e.target.value)}
              >
                <option value="all">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="processing">Processing</option>
                <option value="shipped">Shipped</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            {orderMessage && <p className="auth-success">{orderMessage}</p>}

            {orderLoading ? (
              <p>Loading orders...</p>
            ) : filteredOrders.length === 0 ? (
              <p>No customer orders match this filter.</p>
            ) : (
              <div className="admin-product-list">
                {filteredOrders.map((order) => (
                  <div className="order-history-card" key={order.id}>
                    <div className="order-history-head">
                      <div>
                        <h3>Order #{order.id} — {order.full_name}</h3>
                        <p className="order-date">
                          {order.email} •{' '}
                          {order.customer_phone || order.phone || 'No phone'} •{' '}
                          {new Date(order.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <strong>{formatNaira(order.total_amount)}</strong>
                    </div>

                    <div className="order-info-grid">
                      <div>
                        <span>Delivery Address</span>
                        <strong>{order.delivery_address}</strong>
                      </div>
                      <div>
                        <span>Payment Method</span>
                        <strong>
                          {order.payment_method || 'bank_transfer'}
                          {order.payment_last4 ? ` (•••• ${order.payment_last4})` : ''}
                        </strong>
                      </div>
                      <div>
                        <span>Payer Name</span>
                        <strong>{order.payer_name || order.full_name}</strong>
                      </div>
                      {order.payment_reference && (
                        <div>
                          <span>Transfer Reference</span>
                          <strong>{order.payment_reference}</strong>
                        </div>
                      )}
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

                    <div className="admin-order-controls">
                      <div className="checkout-field">
                        <label>Order Status</label>
                        <select
                          value={order.order_status}
                          onChange={(e) =>
                            updateOrderStatus(order.id, e.target.value)
                          }
                        >
                          <option value="pending">Pending</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="processing">Processing</option>
                          <option value="shipped">Shipped</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </div>

                      <div className="checkout-field">
                        <label>Payment Status</label>
                        <select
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
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'customers' && (
          <section className="admin-card">
            <h2>Registered Customers ({adminCustomers.length})</h2>

            {customerMessage && <p className="auth-success">{customerMessage}</p>}

            {customerLoading ? (
              <p>Loading customers...</p>
            ) : adminCustomers.length === 0 ? (
              <p>No registered customers yet.</p>
            ) : (
              <div className="admin-product-list">
                {adminCustomers.map((customer) => (
                  <div className="admin-product" key={customer.id}>
                    <div>
                      <h3>{customer.full_name}</h3>
                      <p>
                        {customer.email} • {customer.phone || 'No phone'}
                      </p>
                      <p>
                        Type: <strong>{customer.customer_type}</strong> • Wholesale:{' '}
                        <strong>
                          {customer.wholesale_approved ? 'Approved' : 'Not approved'}
                        </strong>
                      </p>
                      <p>
                        Orders: {customer.order_count || 0} • Spent:{' '}
                        {formatNaira(customer.total_spent || 0)} • Joined:{' '}
                        {new Date(customer.created_at).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="admin-btn-group">
                      {customer.customer_type === 'wholesale' ? (
                        <>
                          <button
                            type="button"
                            className="cart-btn"
                            onClick={() =>
                              updateCustomerAccount(customer.id, {
                                customer_type: 'wholesale',
                                wholesale_approved: !customer.wholesale_approved
                              })
                            }
                          >
                            {customer.wholesale_approved
                              ? 'Revoke Wholesale'
                              : 'Approve Wholesale'}
                          </button>
                          <button
                            type="button"
                            className="nav-pill-btn nav-pill-outline"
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
                          className="nav-pill-btn nav-pill-outline"
                          onClick={() =>
                            updateCustomerAccount(customer.id, {
                              customer_type: 'wholesale',
                              wholesale_approved: true
                            })
                          }
                        >
                          Upgrade &amp; Approve Wholesale
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
