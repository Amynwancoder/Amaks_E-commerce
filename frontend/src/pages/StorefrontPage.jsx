import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import CartDrawer from '../components/CartDrawer';
import Categories from '../components/Categories';
import Footer from '../components/Footer';
import Hero from '../components/Hero';
import Navbar from '../components/Navbar';
import ProductGrid from '../components/ProductGrid';
import ProductModal from '../components/ProductModal';
import { formatNaira, getEffectivePrice } from '../utils/pricing';
import { getStoredToken } from '../utils/storage';

export default function StorefrontPage({
  user,
  cart,
  setCart,
  onLogout,
  onNavigate
}) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [showCart, setShowCart] = useState(false);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [checkoutMessage, setCheckoutMessage] = useState('');
  const [checkoutLoading, setCheckoutLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;

    apiRequest('/products')
      .then((data) => {
        if (!cancelled) {
          setProducts(data.products || []);
          setError('');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Could not load products. Please try again.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (showCart) {
      document.getElementById('shopping-cart')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    }
  }, [showCart]);

  const addToCart = (product) => {
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id);
      if (existing) {
        return current.map((item) =>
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
    setCart((current) =>
      current
        .map((item) =>
          item.id === id ? { ...item, quantity: item.quantity + amount } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (id) => {
    setCart((current) => current.filter((item) => item.id !== id));
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    setCheckoutMessage('');

    const token = getStoredToken();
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
      const data = await apiRequest('/orders', {
        method: 'POST',
        token,
        body: {
          delivery_address: deliveryAddress,
          items: cart.map((item) => ({
            product_id: item.id,
            quantity: item.quantity
          }))
        }
      });

      setCheckoutMessage(
        `Order #${data.orderId} placed successfully! Total: ${formatNaira(
          data.totalAmount
        )}`
      );
      setCart([]);
      setDeliveryAddress('');
    } catch (err) {
      setCheckoutMessage(
        err.status ? err.message : 'Unable to connect to the server.'
      );
    } finally {
      setCheckoutLoading(false);
    }
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cart.reduce(
    (total, item) => total + getEffectivePrice(item, user) * item.quantity,
    0
  );

  const filteredProducts = selectedCategory
    ? products.filter(
        (product) =>
          product.category_name?.toLowerCase() === selectedCategory.toLowerCase()
      )
    : products;

  return (
    <div className="app">
      <Navbar
        user={user}
        cartCount={cartCount}
        onToggleCart={() => setShowCart((prev) => !prev)}
        onLogout={onLogout}
        onNavigate={onNavigate}
      />

      {showCart && (
        <CartDrawer
          cart={cart}
          user={user}
          cartTotal={cartTotal}
          deliveryAddress={deliveryAddress}
          checkoutMessage={checkoutMessage}
          checkoutLoading={checkoutLoading}
          onClose={() => setShowCart(false)}
          onChangeQuantity={changeCartQuantity}
          onRemoveItem={removeFromCart}
          onDeliveryAddressChange={setDeliveryAddress}
          onCheckout={handleCheckout}
        />
      )}

      <main>
        <Hero />
        <Categories onSelectCategory={setSelectedCategory} />
        <ProductGrid
          products={filteredProducts}
          user={user}
          loading={loading}
          error={error}
          selectedCategory={selectedCategory}
          onClearCategory={() => setSelectedCategory('')}
          onSelectProduct={setSelectedProduct}
          onAddToCart={addToCart}
        />
      </main>

      <Footer />

      <ProductModal
        product={selectedProduct}
        user={user}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={addToCart}
      />
    </div>
  );
}
