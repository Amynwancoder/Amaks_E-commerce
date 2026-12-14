
import './App.css';
import { useEffect, useState } from 'react';

const rawApiUrl = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/+$/, '');
const API = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl}/api`;
const path = window.location.pathname;

function App() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [adminOrders, setAdminOrders] = useState([]);
  const [orderLoading, setOrderLoading] = useState(false);
  const [orderMessage, setOrderMessage] = useState('');
  const [error, setError] = useState('');
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('amaksUser')) || null;
    } catch {
      return null;
    }
  });

  const [dashboardStats, setDashboardStats] = useState({
    total_products: 0,
    total_customers: 0,
    total_orders: 0,
    total_sales: 0
  });


  const [adminCustomers, setAdminCustomers] = useState([]);
  const [customerLoading, setCustomerLoading] = useState(false);
  const [customerMessage, setCustomerMessage] = useState('');
  const [myOrders, setMyOrders] = useState([]);
  const [myOrdersLoading, setMyOrdersLoading] = useState(
    () => path === '/dashboard' && Boolean(user) && user.role !== 'admin'
  );
  const [myOrdersError, setMyOrdersError] = useState('');

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    customer_type: 'retail'
  });

  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [cart, setCart] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('amaksCart')) || [];
    } catch {
      return [];
    }
  });
  const [showCart, setShowCart] = useState(false);

  useEffect(() => {
    localStorage.setItem('amaksCart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
  if (showCart) {
    document.getElementById('shopping-cart')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    });
  }
}, [showCart]);

  const addToCart = (product) => {
    setCart(current => {
      const existing = current.find(item => item.id === product.id);

      if (existing) {
        return current.map(item =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...current, { ...product, quantity: 1 }];
    });

    setShowCart(true);
  };

  const changeCartQuantity = (id, amount) => {
    setCart(current =>
      current
        .map(item =>
          item.id === id
            ? { ...item, quantity: item.quantity + amount }
            : item
        )
        .filter(item => item.quantity > 0)
    );
  };

  const removeFromCart = (id) => {
    setCart(current => current.filter(item => item.id !== id));
  };


const handleCheckout = async (e) => {
  e.preventDefault();
  setCheckoutMessage('');

  const token = localStorage.getItem('amaksToken');

  if (!token) {
    setCheckoutMessage('Please log in before placing an order.');
    return;
  }

  if (cart.length === 0) {
    setCheckoutMessage('Your shopping cart is empty.');
    return;
  }

  try {
    setCheckoutLoading(true);

    const response = await fetch(`${API}/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        delivery_address: deliveryAddress,
        items: cart.map(item => ({
          product_id: item.id,
          quantity: item.quantity
        }))
      })
    });

    const data = await response.json();

    if (!response.ok) {
      setCheckoutMessage(data.message || 'Unable to place order.');
      return;
    }

    setCheckoutMessage(
      `Order #${data.orderId} placed successfully! Total: ₦${Number(data.totalAmount).toLocaleString()}`
    );

setCart([]);
setDeliveryAddress('');

  } catch (error) {
    setCheckoutMessage('Unable to connect to the server.');
  } finally {
    setCheckoutLoading(false);
  }
};


  const cartTotal = cart.reduce(
    (total, item) => total + Number(item.retail_price) * item.quantity,
    0
  );

const [deliveryAddress, setDeliveryAddress] = useState('');
const [checkoutMessage, setCheckoutMessage] = useState('');
const [checkoutLoading, setCheckoutLoading] = useState(false);

  const filteredProducts = selectedCategory
    ? products.filter(product =>
      product.category_name?.toLowerCase() === selectedCategory.toLowerCase()
    )
    : products;


  const emptyProduct = {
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

  const [adminProducts, setAdminProducts] = useState([]);
  const [productForm, setProductForm] = useState(emptyProduct);
  const [editingProduct, setEditingProduct] = useState(null);
  const [productMessage, setProductMessage] = useState('');
  const [productLoading, setProductLoading] = useState(false);

  const [message, setMessage] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    if (path !== '/') return;

    fetch(`${API}/products`)
      .then(response => {
        if (!response.ok) throw new Error('Unable to load products');
        return response.json();
      })
      .then(data => setProducts(data.products || []))
      .catch(() => setError('Could not load products. Please try again.'))
      .finally(() => setLoading(false));
  }, []);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setMessage('');
    setAuthError('');
    setAuthLoading(true);

    const isRegister = path === '/register';
    const isAdminLogin = path === '/admin/login';
    const endpoint = isRegister ? 'register' : 'login';

    try {
      const response = await fetch(`${API}/auth/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Something went wrong.');
      }

      if (isRegister) {
        if (data.token && data.user) {
          localStorage.setItem('amaksToken', data.token);
          localStorage.setItem('amaksUser', JSON.stringify(data.user));
          window.location.href = data.user.role === 'admin'
            ? '/admin/dashboard'
            : '/dashboard';
          return;
        }

        setMessage('Registration successful! You can now log in.');
        setForm({
          full_name: '',
          email: form.email,
          phone: '',
          password: '',
          customer_type: 'retail'
        });
        return;
      }

      if (isAdminLogin && data.user.role !== 'admin') {
        throw new Error('This account is not authorized as an administrator.');
      }

      localStorage.setItem('amaksToken', data.token);
      localStorage.setItem('amaksUser', JSON.stringify(data.user));

      window.location.href = data.user.role === 'admin'
        ? '/admin/dashboard'
        : '/';
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  function logout() {
    localStorage.removeItem('amaksToken');
    localStorage.removeItem('amaksUser');
    window.location.href = '/';
  }

  const loadAdminProducts = async () => {
    try {
      setProductLoading(true);
      const response = await fetch(`${API}/products`);
      const data = await response.json();

      if (data.success) {
        setAdminProducts(data.products);
      }
    } catch (error) {
      setProductMessage('Could not load products.');
    } finally {
      setProductLoading(false);
    }
  };

  useEffect(() => {
    if (path === '/admin/dashboard' && user?.role === 'admin') {
      loadAdminProducts();
    }
  }, [path, user]);

  const handleProductSubmit = async (e) => {
    e.preventDefault();
    setProductMessage('');

    const token = localStorage.getItem('amaksToken');
    const url = editingProduct
      ? `${API}/products/${editingProduct}`
      : `${API}/products`;

    try {
      const response = await fetch(url, {
        method: editingProduct ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          ...productForm,
          category_id: Number(productForm.category_id),
          retail_price: Number(productForm.retail_price),
          wholesale_price: productForm.wholesale_price
            ? Number(productForm.wholesale_price)
            : null,
          stock_quantity: Number(productForm.stock_quantity || 0)
        })
      });

      const data = await response.json();

      if (!response.ok) {
        setProductMessage(data.message || 'Unable to save product.');
        return;
      }

      setProductMessage(data.message);
      setProductForm(emptyProduct);
      setEditingProduct(null);
      loadAdminProducts();
    } catch (error) {
      setProductMessage('Unable to connect to the server.');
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

    const token = localStorage.getItem('amaksToken');

    try {
      const response = await fetch(
        `${API}/products/${id}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      const data = await response.json();
      setProductMessage(data.message || 'Product removed.');
      loadAdminProducts();
    } catch (error) {
      setProductMessage('Unable to remove product.');
    }
  };

  const loadAdminOrders = async () => {
    try {
      setOrderLoading(true);

      const token = localStorage.getItem('amaksToken');

      const response = await fetch(`${API}/orders`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setAdminOrders(data.orders);
      } else {
        setOrderMessage(data.message || 'Unable to load orders.');
      }
    } catch (error) {
      setOrderMessage('Could not connect to the server.');
    } finally {
      setOrderLoading(false);
    }
  };

  useEffect(() => {
    if (path === '/admin/dashboard' && user?.role === 'admin') {
      loadAdminOrders();
    }
  }, [path, user]);

  const updateOrderStatus = async (orderId, status) => {
    const token = localStorage.getItem('amaksToken');

    try {
      const response = await fetch(
        `${API}/orders/${orderId}/status`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ order_status: status })
        }
      );

      const data = await response.json();

      setOrderMessage(data.message || 'Order updated.');

      if (response.ok) {
        loadAdminOrders();
      }
    } catch (error) {
      setOrderMessage('Unable to update order.');
    }
  };

  const loadAdminCustomers = async () => {
    try {
      setCustomerLoading(true);

      const response = await fetch(`${API}/customers`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('amaksToken')}`
        }
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setAdminCustomers(data.customers);
      } else {
        setCustomerMessage(data.message || 'Unable to load customers.');
      }
    } catch (error) {
      setCustomerMessage('Could not connect to the server.');
    } finally {
      setCustomerLoading(false);
    }
  };

  useEffect(() => {
    if (path === '/admin/dashboard' && user?.role === 'admin') {
      loadAdminCustomers();
    }
  }, [path, user]);

  const loadDashboardStats = async () => {
    try {
      const response = await fetch(`${API}/stats`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('amaksToken')}`
        }
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setDashboardStats(data.stats);
      }
    } catch (error) {
      console.log('Could not load dashboard statistics.');
    }
  };

  useEffect(() => {
    if (path === '/admin/dashboard' && user?.role === 'admin') {
      loadDashboardStats();
    }
  }, [path, user]);

  useEffect(() => {
    if (path !== '/dashboard' || !user || user.role === 'admin') return;

    const token = localStorage.getItem('amaksToken');
    if (!token) return;

    let cancelled = false;

    fetch(`${API}/orders/my-orders`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    })
      .then(async response => {
        const data = await response.json();
        if (!response.ok || !data.success) {
          throw new Error(data.message || 'Unable to load your orders.');
        }
        if (!cancelled) {
          setMyOrdersError('');
          setMyOrders(data.orders || []);
        }
      })
      .catch(err => {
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

  // CUSTOMER DASHBOARD
  if (path === '/dashboard') {
    if (!user) {
      return (
        <div className="auth-page">
          <div className="auth-card">
            <a href="/" className="auth-brand">AMAKS <span>PERFUMERY</span></a>
            <h2>Sign In Required</h2>
            <p>Please log in or create an account to view your dashboard.</p>
            <a className="auth-submit" href="/login">Login</a>
            <p className="auth-switch">
              Don&apos;t have an account? <a href="/register">Register</a>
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
            <a className="auth-submit" href="/admin/dashboard">Go to Admin Dashboard</a>
          </div>
        </div>
      );
    }

    return (
      <div className="admin-page">
        <header className="admin-header">
          <a href="/" className="logo">AMAKS <span>PERFUMERY</span></a>
          <div className="nav-actions">
            <a className="cart-btn" href="/">Shop</a>
            <button className="cart-btn" onClick={logout}>Logout</button>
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
              <a href="/#shop">Browse the collection</a>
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
                {myOrders.map(order => (
                  <div className="admin-product" key={order.id}>
                    <div>
                      <h3>Order #{order.id}</h3>
                      <p>Status: {order.order_status}</p>
                      <p>Delivery Address: {order.delivery_address}</p>
                      <p>Total: ₦{Number(order.total_amount).toLocaleString()}</p>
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



  // ADMIN DASHBOARD
  if (path === '/admin/dashboard') {
    if (!user || user.role !== 'admin') {
      return (
        <div className="auth-page">
          <div className="auth-card">
            <h2>Administrator Access Required</h2>
            <p>Please sign in with an administrator account.</p>
            <a className="auth-submit" href="/admin/login">Admin Login</a>
          </div>
        </div>
      );
    }

    return (
      <div className="admin-page">
        <header className="admin-header">
          <div className="logo">AMAKS <span>ADMINISTRATION</span></div>
          <button className="cart-btn" onClick={logout}>Logout</button>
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
              <h2>₦{Number(dashboardStats.total_sales).toLocaleString()}</h2>
            </div>
          </div>
          <p>Manage your Amaks Perfumery products here.</p>

          <section className="admin-card">
            <h2>{editingProduct ? 'Edit Product' : 'Add New Product'}</h2>

            <form onSubmit={handleProductSubmit} className="product-form">
              <input placeholder="Product Name" required
                value={productForm.name}
                onChange={e => setProductForm({ ...productForm, name: e.target.value })} />

              <input placeholder="Category ID (1-6)" type="number" min="1" required
                value={productForm.category_id}
                onChange={e => setProductForm({ ...productForm, category_id: e.target.value })} />

              <input placeholder="Brand"
                value={productForm.brand}
                onChange={e => setProductForm({ ...productForm, brand: e.target.value })} />

              <input placeholder="Size (e.g. 25ml)"
                value={productForm.size}
                onChange={e => setProductForm({ ...productForm, size: e.target.value })} />

              <input placeholder="Retail Price (₦)" type="number" min="0" step="0.01" required
                value={productForm.retail_price}
                onChange={e => setProductForm({ ...productForm, retail_price: e.target.value })} />

              <input placeholder="Wholesale Price (₦)" type="number" min="0" step="0.01"
                value={productForm.wholesale_price}
                onChange={e => setProductForm({ ...productForm, wholesale_price: e.target.value })} />

              <input placeholder="Stock Quantity" type="number" min="0"
                value={productForm.stock_quantity}
                onChange={e => setProductForm({ ...productForm, stock_quantity: e.target.value })} />

              <input placeholder="Product Image URL"
                value={productForm.image_url}
                onChange={e => setProductForm({ ...productForm, image_url: e.target.value })} />

              <textarea placeholder="Product Description"
                value={productForm.description}
                onChange={e => setProductForm({ ...productForm, description: e.target.value })} />

              <button type="submit" className="auth-submit">
                {editingProduct ? 'Update Product' : 'Add Product'}
              </button>

              {editingProduct && (
                <button type="button" className="cart-btn"
                  onClick={() => {
                    setEditingProduct(null);
                    setProductForm(emptyProduct);
                  }}>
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
                {adminProducts.map(product => (
                  <div className="admin-product" key={product.id}>
                    <div>
                      <h3>{product.name}</h3>
                      <p>Category: {product.category_name || product.category_id}</p>
                      <p>Retail: ₦{Number(product.retail_price).toLocaleString()}</p>
                      <p>Stock: {product.stock_quantity}</p>
                    </div>

                    <div>
                      <button className="cart-btn"
                        onClick={() => handleEditProduct(product)}>
                        Edit
                      </button>

                      <button className="cart-btn"
                        onClick={() => handleDeleteProduct(product.id)}>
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
                {adminOrders.map(order => (
                  <div className="admin-product" key={order.id}>
                    <div>
                      <h3>Order #{order.id}</h3>
                      <p>Customer: {order.full_name}</p>
                      <p>Email: {order.email}</p>
                      <p>Phone: {order.phone || 'Not provided'}</p>
                      <p>
                        Total: ₦{Number(order.total_amount).toLocaleString()}
                      </p>
                      <p>
                        Date: {new Date(order.created_at).toLocaleDateString()}
                      </p>
                    </div>

                    <div>
                      <label>Order Status</label>
                      <select
                        value={order.order_status}
                        onChange={e =>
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
                {adminCustomers.map(customer => (
                  <div className="admin-product" key={customer.id}>
                    <div>
                      <h3>{customer.full_name}</h3>
                      <p>Email: {customer.email}</p>
                      <p>Phone: {customer.phone || 'Not provided'}</p>
                      <p>Customer Type: {customer.customer_type}</p>
                      <p>
                        Wholesale Approval: {customer.wholesale_approved ? 'Approved' : 'Not approved'}
                      </p>
                      <p>
                        Registered: {new Date(customer.created_at).toLocaleDateString()}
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
  // CUSTOMER AND ADMIN LOGIN / REGISTRATION PAGES
  if (
    path === '/login' ||
    path === '/register' ||
    path === '/admin/login'
  ) {
    const isRegister = path === '/register';
    const isAdminLogin = path === '/admin/login';

    return (
      <div className="auth-page">
        <div className="auth-card">
          <a href="/" className="auth-brand">AMAKS <span>PERFUMERY</span></a>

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
              {isRegister ? 'Already have an account?' : "Don't have an account?"}
              {' '}
              <a href={isRegister ? '/login' : '/register'}>
                {isRegister ? 'Login' : 'Register'}
              </a>
            </p>
          )}

          {isAdminLogin && (
            <p className="auth-switch">
              <a href="/">Return to Amaks website</a>
            </p>
          )}

          {!isAdminLogin && (
            <p className="admin-link">
              <a href="/admin/login">Administrator? Login here</a>
            </p>
          )}
        </div>
      </div>
    );
  }

  // MAIN HOMEPAGE
  return (
    <div className="app">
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
              >
                Dashboard
              </a>
              <button className="cart-btn" onClick={logout}>Logout</button>
            </>
          ) : (
            <>
              <a className="cart-btn" href="/login">Login</a>
              <a className="cart-btn" href="/register">Register</a>
            </>
          )}
          <a className="admin-nav-link" href="/admin/login">Admin</a>
          <button
            className="cart-btn"
            onClick={() => setShowCart(!showCart)}
          >
            Cart ({cart.reduce((sum, item) => sum + item.quantity, 0)})
          </button>
        </div>
      </header>

 
{showCart && (
  <section className="shopping-cart" id="shopping-cart">
    <div className="cart-heading">
      <h2>Your Shopping Cart</h2>
      <button onClick={() => setShowCart(false)}>Close ✕</button>
    </div>

    {cart.length === 0 ? (
      <p>Your cart is empty. Explore our fragrances!</p>
    ) : (
      <>
        {cart.map(item => (
          <div className="cart-item" key={item.id}>
            <div>
              <h3>{item.name}</h3>
              <p>₦{Number(item.retail_price).toLocaleString()}</p>

              <div className="quantity-controls">
                <button onClick={() => changeCartQuantity(item.id, -1)}>
                  −
                </button>
                <span>{item.quantity}</span>
                <button onClick={() => changeCartQuantity(item.id, 1)}>
                  +
                </button>
              </div>
            </div>

            <button onClick={() => removeFromCart(item.id)}>
              Remove
            </button>
          </div>
        ))}

        <h3>Cart Total: ₦{cartTotal.toLocaleString()}</h3>

        <form onSubmit={handleCheckout} className="checkout-form">
          <h3>Delivery Details</h3>

          <label htmlFor="deliveryAddress">
            Delivery Address
          </label>

          <textarea
            id="deliveryAddress"
            value={deliveryAddress}
            onChange={(e) => setDeliveryAddress(e.target.value)}
            placeholder="Enter your full delivery address"
            required
          />

          <button type="submit" disabled={checkoutLoading}>
            {checkoutLoading ? 'Placing Order...' : 'Place Order'}
          </button>
        </form>

        {checkoutMessage && (
          <p className="checkout-message">{checkoutMessage}</p>
        )}

        <a
          className="add-cart-btn"
          target="_blank"
          rel="noreferrer"
          href={`https://wa.me/2348036639924?text=${encodeURIComponent(
            `Hello Amaks Perfumery, I want to order:\n${cart.map(item =>
              `${item.name} x ${item.quantity} = ₦${(
                Number(item.retail_price) * item.quantity
              ).toLocaleString()}`
            ).join('\n')}\nTotal: ₦${cartTotal.toLocaleString()}`
          )}`}
        >
          Proceed to Order on WhatsApp
        </a>
      </>
    )}
  </section>
)}


      <main>
        <section className="hero" id="home">
          <div className="hero-content">
            <p className="eyebrow">YOUR SCENT. YOUR STATEMENT.</p>
            <h1>Discover Scents<br />That <span>Define You.</span></h1>
            <p className="hero-text">
              Explore captivating fragrances for every mood,
              moment and personality. Shop retail or buy wholesale
              at Amaks Perfumery.
            </p>
            <div className="hero-buttons">
              <a href="#shop" className="shop-btn">Shop Collection</a>
              <a href="#categories" className="wholesale-btn">Explore Collections</a>
            </div>
          </div>
        </section>

        <section className="categories" id="categories">
          <h2>Explore Our Collections</h2>
          <p>Find your signature scent.</p>
          <div className="category-grid">
            {[
              { name: 'For Her', icon: '🌸', color: 'pink', desc: 'Beautiful feminine fragrances' },
              { name: 'For Him', icon: '🕴️', color: 'lavender', desc: 'Bold and captivating scents' },
              { name: 'Unisex', icon: '✨', color: 'peach', desc: 'Fragrances for everyone' },
              { name: 'Perfume Oils', icon: '💧', color: 'sage', desc: 'Quality concentrated scents' },
              { name: 'Body Mists', icon: '🌺', color: 'yellow', desc: 'Freshness for every day' },
              { name: 'Gift Sets', icon: '🎁', color: 'blue', desc: 'Thoughtful fragrance gifts' }
            ].map(category => (
              <button
                type="button"
                className={`category-card ${category.color}`}
                key={category.name}
                onClick={() => {
                  setSelectedCategory(category.name);
                  document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                <span>{category.icon}</span>
                <h3>{category.name}</h3>
                <p>{category.desc}</p>
                <strong>Explore Collection →</strong>
              </button>
            ))}
          </div>
        </section>

        <section className="featured-products" id="shop">
          <div className="section-heading">
            <p className="eyebrow">OUR SELECTION</p>
            <h2>Featured Fragrances</h2>
            <p>Discover some of our popular fragrance picks.</p>
          </div>

          {loading && <p>Loading our fragrances...</p>}
          {error && <p>{error}</p>}

          {selectedCategory && (
            <div className="filter-heading">
              <h3>{selectedCategory} Collection</h3>
              <button onClick={() => setSelectedCategory('')}>
                View All Products
              </button>
            </div>
          )}

          <div className="product-grid">
            {filteredProducts.map(product => (
              <div className="product-card" key={product.id}>

                <div className="product-image">
                  {product.image_url ? (
                    <img
                      src={product.image_url}
                      alt={product.name}
                      onError={e => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  ) : (
                    <span>Product image coming soon</span>
                  )}
                </div>

                <h3>{product.name}</h3>
                <p>{product.description}</p>
                <p>{product.category_name}</p>

                <h4>₦{Number(product.retail_price).toLocaleString()}</h4>

                <div className="product-actions">
                  <button
                    className="view-btn"
                    onClick={() => setSelectedProduct(product)}
                  >
                    View Product
                  </button>

                  <button
                    className="add-cart-btn"
                    onClick={() => addToCart(product)}
                  >
                    Add to Cart
                  </button>
                </div>
              </div>
            ))}
          </div>

          {!loading && !error && filteredProducts.length === 0 && (
            <p>No products available yet.</p>
          )}
        </section>
      </main>

      <footer id="contact" className="amaks-footer">
        <h3>AMAKS PERFUMERY</h3>
        <p>Discover scents that define you.</p>
        <p>WhatsApp: 08036639924</p>
        <p>Email: amaksperfumery@gmail.com</p>
        <p>© {new Date().getFullYear()} Amaks Perfumery. All rights reserved.</p>
      </footer>

      {selectedProduct && (
  <div className="product-modal">
    <div className="product-modal-content">
      <button
        className="modal-close"
        onClick={() => setSelectedProduct(null)}
      >
        ✕
      </button>

      {selectedProduct.image_url && (
        <img
          src={selectedProduct.image_url}
          alt={selectedProduct.name}
        />
      )}

      <h2>{selectedProduct.name}</h2>
      <p>{selectedProduct.description}</p>
      <p>Category: {selectedProduct.category_name}</p>
      <p>Size: {selectedProduct.size || 'Not specified'}</p>
      <h3>₦{Number(selectedProduct.retail_price).toLocaleString()}</h3>

      <button
        className="add-cart-btn"
        onClick={() => {
          addToCart(selectedProduct);
          setSelectedProduct(null);
        }}
      >
        Add to Cart
      </button>
    </div>
  </div>
)}
    </div>
  );
}

export default App;
