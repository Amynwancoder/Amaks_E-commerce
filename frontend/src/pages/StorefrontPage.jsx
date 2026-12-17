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

const EMPTY_CARD = {
  cardNumber: '',
  expiry: '',
  cvv: ''
};

function detectCardBrand(number) {
  const digits = number.replace(/\D/g, '');
  if (digits.startsWith('4')) return 'Visa';
  if (/^5[1-5]/.test(digits) || /^2[2-7]/.test(digits)) return 'Mastercard';
  if (/^(506|650)/.test(digits)) return 'Verve';
  return 'Card';
}

export default function StorefrontPage({
  user,
  cart,
  setCart,
  onLogout,
  onNavigate,
  onUserUpdate
}) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [showCart, setShowCart] = useState(false);

  const [checkoutDraft, setCheckoutDraft] = useState({});
  const [paymentReference, setPaymentReference] = useState('');
  const [cardDetails, setCardDetails] = useState(EMPTY_CARD);
  const [savePaymentProfile, setSavePaymentProfile] = useState(true);

  const [cartNotice, setCartNotice] = useState('');
  const [checkoutStatus, setCheckoutStatus] = useState({ type: '', text: '' });
  const [checkoutLoading, setCheckoutLoading] = useState(false);

  const deliveryAddress =
    checkoutDraft.deliveryAddress ?? user?.default_delivery_address ?? '';
  const customerPhone = checkoutDraft.customerPhone ?? user?.phone ?? '';
  const paymentMethod =
    checkoutDraft.paymentMethod ??
    user?.preferred_payment_method ??
    'bank_transfer';
  const payerName =
    checkoutDraft.payerName ?? user?.billing_name ?? user?.full_name ?? '';

  useEffect(() => {
    let cancelled = false;

    apiRequest('/products')
      .then((data) => {
        if (cancelled) return;
        const freshProducts = data.products || [];
        setProducts(freshProducts);
        setError('');

        // Reconcile stored cart items with live product prices and stock
        setCart((current) => {
          if (current.length === 0) return current;
          const productMap = new Map(freshProducts.map((p) => [p.id, p]));
          return current
            .map((item) => {
              const live = productMap.get(item.id);
              if (!live || Number(live.stock_quantity) <= 0) return null;
              const maxQty = Number(live.stock_quantity);
              return {
                ...live,
                quantity: Math.min(Math.max(1, Number(item.quantity) || 1), maxQty)
              };
            })
            .filter(Boolean);
        });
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
  }, [setCart]);

  useEffect(() => {
    if (!showCart) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowCart(false);
      }
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showCart]);

  const addToCart = (product) => {
    const stock = Number(product.stock_quantity ?? 0);
    if (stock <= 0) {
      setCartNotice(`${product.name} is currently out of stock.`);
      setShowCart(true);
      return;
    }

    let reachedLimit = false;
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id);
      if (existing) {
        if (existing.quantity >= stock) {
          reachedLimit = true;
          return current;
        }
        return current.map((item) =>
          item.id === product.id
            ? { ...product, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...current, { ...product, quantity: 1 }];
    });

    setCheckoutStatus({ type: '', text: '' });
    setCartNotice(
      reachedLimit
        ? `Maximum available stock (${stock}) reached for ${product.name}.`
        : `${product.name} added to your cart.`
    );
    setShowCart(true);
  };

  const changeCartQuantity = (id, amount) => {
    setCheckoutStatus({ type: '', text: '' });
    setCartNotice('');
    setCart((current) =>
      current
        .map((item) => {
          if (item.id !== id) return item;
          const liveProduct = products.find((p) => p.id === id) || item;
          const maxStock = Number(liveProduct.stock_quantity ?? item.stock_quantity ?? 0);
          const nextQty = item.quantity + amount;
          if (amount > 0 && maxStock > 0 && nextQty > maxStock) {
            setCartNotice(`Only ${maxStock} left in stock for ${item.name}.`);
            return item;
          }
          return { ...item, quantity: nextQty };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (id) => {
    setCheckoutStatus({ type: '', text: '' });
    setCartNotice('');
    setCart((current) => current.filter((item) => item.id !== id));
  };

  const clearCart = () => {
    setCheckoutStatus({ type: '', text: '' });
    setCartNotice('');
    setCart([]);
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    setCheckoutStatus({ type: '', text: '' });

    const token = getStoredToken();
    if (!token) {
      setCheckoutStatus({
        type: 'error',
        text: 'Please log in before placing an order.'
      });
      return;
    }

    if (user?.role === 'admin') {
      setCheckoutStatus({
        type: 'error',
        text: 'Please sign in with a customer account to place orders.'
      });
      return;
    }

    if (cart.length === 0) {
      setCheckoutStatus({
        type: 'error',
        text: 'Your shopping cart is empty.'
      });
      return;
    }

    if (!deliveryAddress.trim()) {
      setCheckoutStatus({
        type: 'error',
        text: 'Please enter your delivery address.'
      });
      return;
    }

    if (!customerPhone.trim()) {
      setCheckoutStatus({
        type: 'error',
        text: 'Please enter a contact phone number for delivery.'
      });
      return;
    }

    let paymentLast4 = '';
    let cardBrand = '';

    if (paymentMethod === 'card') {
      const digits = cardDetails.cardNumber.replace(/\D/g, '');
      if (digits.length < 13 || digits.length > 19) {
        setCheckoutStatus({
          type: 'error',
          text: 'Please enter a valid card number.'
        });
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(cardDetails.expiry.trim())) {
        setCheckoutStatus({
          type: 'error',
          text: 'Please enter card expiry in MM/YY format.'
        });
        return;
      }
      if (!/^\d{3,4}$/.test(cardDetails.cvv.trim())) {
        setCheckoutStatus({
          type: 'error',
          text: 'Please enter a valid 3 or 4 digit CVV.'
        });
        return;
      }
      if (!payerName.trim()) {
        setCheckoutStatus({
          type: 'error',
          text: 'Please enter the cardholder name.'
        });
        return;
      }
      paymentLast4 = digits.slice(-4);
      cardBrand = detectCardBrand(digits);
    }

    if (paymentMethod === 'bank_transfer' && !payerName.trim()) {
      setCheckoutStatus({
        type: 'error',
        text: 'Please enter the account/sender name used for the transfer.'
      });
      return;
    }

    try {
      setCheckoutLoading(true);
      const data = await apiRequest('/orders', {
        method: 'POST',
        token,
        body: {
          delivery_address: deliveryAddress.trim(),
          customer_phone: customerPhone.trim(),
          payment_method: paymentMethod,
          payment_reference:
            paymentMethod === 'bank_transfer' ? paymentReference.trim() : '',
          payer_name: payerName.trim(),
          payment_last4: paymentLast4 || undefined,
          items: cart.map((item) => ({
            product_id: item.id,
            quantity: item.quantity
          }))
        }
      });

      if (savePaymentProfile) {
        try {
          const profileRes = await apiRequest('/auth/payment-profile', {
            method: 'PUT',
            token,
            body: {
              phone: customerPhone.trim(),
              default_delivery_address: deliveryAddress.trim(),
              preferred_payment_method: paymentMethod,
              billing_name: payerName.trim(),
              card_last4: paymentLast4 || user?.card_last4 || '',
              card_brand: cardBrand || user?.card_brand || ''
            }
          });
          if (profileRes.user && onUserUpdate) {
            onUserUpdate(profileRes.user);
          }
        } catch {
          // Non-fatal: order succeeded even if profile preference save fails
        }
      }

      // Update local stock counts immediately after checkout
      setProducts((prev) =>
        prev.map((prod) => {
          const ordered = cart.find((item) => item.id === prod.id);
          if (!ordered) return prod;
          return {
            ...prod,
            stock_quantity: Math.max(0, Number(prod.stock_quantity) - ordered.quantity)
          };
        })
      );

      setCheckoutStatus({
        type: 'success',
        text: `Order #${data.orderId} placed successfully! Total: ${formatNaira(
          data.totalAmount
        )}`
      });
      setCartNotice('');
      setCart([]);
      setPaymentReference('');
      setCardDetails(EMPTY_CARD);
    } catch (err) {
      setCheckoutStatus({
        type: 'error',
        text: err.status ? err.message : 'Unable to connect to the server.'
      });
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
        onToggleCart={() => {
          setCartNotice('');
          setShowCart((prev) => !prev);
        }}
        onLogout={onLogout}
        onNavigate={onNavigate}
      />

      {showCart && (
        <CartDrawer
          cart={cart}
          user={user}
          cartCount={cartCount}
          cartTotal={cartTotal}
          deliveryAddress={deliveryAddress}
          customerPhone={customerPhone}
          paymentMethod={paymentMethod}
          payerName={payerName}
          paymentReference={paymentReference}
          cardDetails={cardDetails}
          savePaymentProfile={savePaymentProfile}
          cartNotice={cartNotice}
          checkoutStatus={checkoutStatus}
          checkoutLoading={checkoutLoading}
          onClose={() => setShowCart(false)}
          onChangeQuantity={changeCartQuantity}
          onRemoveItem={removeFromCart}
          onClearCart={clearCart}
          onDeliveryAddressChange={(val) =>
            setCheckoutDraft((prev) => ({ ...prev, deliveryAddress: val }))
          }
          onCustomerPhoneChange={(val) =>
            setCheckoutDraft((prev) => ({ ...prev, customerPhone: val }))
          }
          onPaymentMethodChange={(nextMethod) => {
            setCheckoutDraft((prev) => ({ ...prev, paymentMethod: nextMethod }));
            setCheckoutStatus({ type: '', text: '' });
          }}
          onPayerNameChange={(val) =>
            setCheckoutDraft((prev) => ({ ...prev, payerName: val }))
          }
          onPaymentReferenceChange={setPaymentReference}
          onCardDetailsChange={setCardDetails}
          onSavePaymentProfileChange={setSavePaymentProfile}
          onCheckout={handleCheckout}
          onNavigate={onNavigate}
        />
      )}

      <main>
        <Hero />
        <Categories
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
        />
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
