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

  const [dashboardStats, setDashboardStats] = useState({
    total_products: 0,
    total_customers: 0,
    total_orders: 0,
    total_sales: 0
  });
  const [categories, setCategories] = useState([]);
  const [adminProducts, setAdminProducts] = useState([]);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productMessage, setProductMessage] = useState('');
  const [productLoading, setProductLoading] = useState(isAdmin);

  const [adminOrders, setAdminOrders] = useState([]);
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

  return (
    <div className="admin-page">
      <header className="admin-header">
        <div className="logo">AMAKS <span>ADMINISTRATION</span></div>
        <div className="nav-actions">
          <a className="cart-btn" href="/" onClick={(e) => handleNav(e, '/')}>
            Storefront
          </a>
          <button className="cart-btn" onClick={onLogout}>Logout</button>
        </div>
      </header>

      <main className="admin-content">
        <p className="eyebrow">ADMINISTRATION</p>
        <h1>Welcome, {user.full_name}</h1>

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

        <p>Manage your Amaks Perfumery products here.</p>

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
                  setProductForm({ ...productForm, category_id: e.target.value })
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
                  setProductForm({ ...productForm, category_id: e.target.value })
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
              placeholder="Size (e.g. 25ml)"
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
                setProductForm({ ...productForm, retail_price: e.target.value })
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
                setProductForm({ ...productForm, image_url: e.target.value })
              }
            />

            <textarea
              placeholder="Product Description"
              value={productForm.description}
              onChange={(e) =>
                setProductForm({ ...productForm, description: e.target.value })
              }
            />

            <button type="submit" className="auth-submit">
              {editingProduct ? 'Update Product' : 'Add Product'}
            </button>

            {editingProduct && (
              <button
                type="button"
                className="cart-btn"
                onClick={() => {
                  setEditingProduct(null);
                  setProductForm(EMPTY_PRODUCT);
                }}
              >
                Cancel Edit
              </button>
            )}
          </form>

          {productMessage && <p>{productMessage}</p>}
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
                    <p>Category: {product.category_name || product.category_id}</p>
                    <p>Retail: {formatNaira(product.retail_price)}</p>
                    <p>Stock: {product.stock_quantity}</p>
                  </div>

                  <div>
                    <button
                      className="cart-btn"
                      onClick={() => handleEditProduct(product)}
                    >
                      Edit
                    </button>

                    <button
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

        <section className="admin-card">
          <h2>Customer Orders ({adminOrders.length})</h2>

          {orderMessage && <p>{orderMessage}</p>}

          {orderLoading ? (
            <p>Loading orders...</p>
          ) : adminOrders.length === 0 ? (
            <p>No customer orders available yet.</p>
          ) : (
            <div className="admin-product-list">
              {adminOrders.map((order) => (
                <div className="admin-product" key={order.id}>
                  <div>
                    <h3>Order #{order.id}</h3>
                    <p>Customer: {order.full_name}</p>
                    <p>Email: {order.email}</p>
                    <p>Phone: {order.customer_phone || order.phone || 'Not provided'}</p>
                    <p>Delivery Address: {order.delivery_address}</p>
                    <p>
                      Payment: {order.payment_method || 'bank_transfer'} ({order.payment_status || 'pending'})
                      {order.payment_last4 ? ` •••• ${order.payment_last4}` : ''}
                    </p>
                    {order.payment_reference && (
                      <p>Reference: {order.payment_reference}</p>
                    )}
                    <p>Total: {formatNaira(order.total_amount)}</p>
                    <p>Date: {new Date(order.created_at).toLocaleDateString()}</p>
                  </div>

                  <div>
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
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="admin-card">
          <h2>Registered Customers ({adminCustomers.length})</h2>

          {customerMessage && <p>{customerMessage}</p>}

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
                    <p>Email: {customer.email}</p>
                    <p>Phone: {customer.phone || 'Not provided'}</p>
                    <p>Customer Type: {customer.customer_type}</p>
                    <p>
                      Wholesale Approval:{' '}
                      {customer.wholesale_approved ? 'Approved' : 'Not approved'}
                    </p>
                    <p>
                      Registered:{' '}
                      {new Date(customer.created_at).toLocaleDateString()}
                    </p>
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
