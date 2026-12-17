import { useState } from 'react';
import { formatNaira, getEffectivePrice } from '../utils/pricing';
import {
  getFallbackProductImage,
  resolveProductImage
} from '../utils/productImage';

const PAYMENT_OPTIONS = [
  {
    id: 'bank_transfer',
    label: 'Bank Transfer',
    hint: 'Direct transfer to Amaks Perfumery'
  },
  {
    id: 'card',
    label: 'Debit / Credit Card',
    hint: 'Visa, Mastercard, or Verve'
  },
  {
    id: 'pay_on_delivery',
    label: 'Pay on Delivery',
    hint: 'Cash or POS on arrival'
  }
];

function formatCardNumber(value) {
  return value
    .replace(/\D/g, '')
    .slice(0, 19)
    .replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiry(value) {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export default function CartDrawer({
  cart,
  user,
  cartCount,
  cartTotal,
  deliveryAddress,
  customerPhone,
  paymentMethod,
  payerName,
  paymentReference,
  cardDetails,
  savePaymentProfile,
  cartNotice,
  checkoutStatus,
  checkoutLoading,
  onClose,
  onChangeQuantity,
  onRemoveItem,
  onClearCart,
  onDeliveryAddressChange,
  onCustomerPhoneChange,
  onPaymentMethodChange,
  onPayerNameChange,
  onPaymentReferenceChange,
  onCardDetailsChange,
  onSavePaymentProfileChange,
  onCheckout,
  onNavigate
}) {
  const [copiedAccount, setCopiedAccount] = useState(false);

  const paymentLabel =
    PAYMENT_OPTIONS.find((opt) => opt.id === paymentMethod)?.label ||
    'Bank Transfer';

  const whatsappText = encodeURIComponent(
    `Hello Amaks Perfumery, I want to order:\n${cart
      .map((item) => {
        const unitPrice = getEffectivePrice(item, user);
        return `${item.name} x ${item.quantity} = ${formatNaira(
          unitPrice * item.quantity
        )}`;
      })
      .join('\n')}\nTotal: ${formatNaira(cartTotal)}\nPayment Method: ${paymentLabel}${
      deliveryAddress.trim() ? `\nDelivery Address: ${deliveryAddress.trim()}` : ''
    }${customerPhone.trim() ? `\nPhone: ${customerPhone.trim()}` : ''}`
  );

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText('0123456789');
      setCopiedAccount(true);
      setTimeout(() => setCopiedAccount(false), 2000);
    } catch {
      setCopiedAccount(false);
    }
  };

  const handleNav = (e, to) => {
    e.preventDefault();
    onClose();
    onNavigate(to);
  };

  return (
    <div
      className="cart-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="cart-drawer" id="shopping-cart">
        <div className="cart-heading">
          <h2 id="cart-drawer-title">
            Shopping Cart ({cartCount})
          </h2>
          <button
            type="button"
            className="cart-close-btn"
            onClick={onClose}
            aria-label="Close shopping cart"
          >
            ✕
          </button>
        </div>

        {cartNotice && (
          <div className="cart-notice" role="status">
            {cartNotice}
          </div>
        )}

        {checkoutStatus?.text && (
          <div
            className={`checkout-alert ${
              checkoutStatus.type === 'success' ? 'success' : 'error'
            }`}
            role="alert"
          >
            <p>{checkoutStatus.text}</p>
            {checkoutStatus.type === 'success' && user && (
              <a
                href="/dashboard"
                className="checkout-alert-link"
                onClick={(e) => handleNav(e, '/dashboard')}
              >
                View Order in Dashboard →
              </a>
            )}
          </div>
        )}

        <div className="cart-drawer-body">
          {cart.length === 0 ? (
            <div className="cart-empty">
              <p>Your shopping cart is currently empty.</p>
              <button
                type="button"
                className="shop-btn"
                onClick={onClose}
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            <>
              <div className="cart-items-header">
                <span>{cart.length} {cart.length === 1 ? 'Product' : 'Products'}</span>
                <button
                  type="button"
                  className="cart-clear-btn"
                  onClick={onClearCart}
                >
                  Clear Cart
                </button>
              </div>

              <div className="cart-items-list">
                {cart.map((item) => {
                  const unitPrice = getEffectivePrice(item, user);
                  const lineTotal = unitPrice * item.quantity;
                  const maxStock = Number(item.stock_quantity ?? 0);
                  const atMax = maxStock > 0 && item.quantity >= maxStock;

                  return (
                    <div className="cart-item" key={item.id}>
                      <div className="cart-item-thumb">
                        <img
                          src={resolveProductImage(item)}
                          alt={item.name}
                          onError={(e) => {
                            const fallback = getFallbackProductImage(item);
                            if (e.currentTarget.src !== fallback) {
                              e.currentTarget.src = fallback;
                            }
                          }}
                        />
                      </div>

                      <div className="cart-item-details">
                        <div className="cart-item-top">
                          <div>
                            <h3>{item.name}</h3>
                            <p className="cart-item-meta">
                              {formatNaira(unitPrice)} each
                              {item.size ? ` • ${item.size}` : ''}
                            </p>
                          </div>
                          <strong className="cart-item-subtotal">
                            {formatNaira(lineTotal)}
                          </strong>
                        </div>

                        <div className="cart-item-actions">
                          <div className="quantity-controls">
                            <button
                              type="button"
                              aria-label={`Decrease quantity of ${item.name}`}
                              onClick={() => onChangeQuantity(item.id, -1)}
                            >
                              −
                            </button>
                            <span>{item.quantity}</span>
                            <button
                              type="button"
                              aria-label={`Increase quantity of ${item.name}`}
                              disabled={atMax}
                              onClick={() => onChangeQuantity(item.id, 1)}
                            >
                              +
                            </button>
                          </div>

                          <button
                            type="button"
                            className="cart-remove-btn"
                            onClick={() => onRemoveItem(item.id)}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="cart-summary-box">
                <div className="cart-summary-row">
                  <span>Items ({cartCount})</span>
                  <span>{formatNaira(cartTotal)}</span>
                </div>
                <div className="cart-summary-row cart-summary-total">
                  <span>Order Total</span>
                  <strong>{formatNaira(cartTotal)}</strong>
                </div>
              </div>

              {!user && (
                <div className="cart-auth-banner">
                  <p>Sign in or create an account to save your order &amp; payment details.</p>
                  <div className="cart-auth-links">
                    <a
                      href="/login"
                      className="nav-pill-btn nav-pill-outline"
                      onClick={(e) => handleNav(e, '/login')}
                    >
                      Login
                    </a>
                    <a
                      href="/register"
                      className="cart-btn"
                      onClick={(e) => handleNav(e, '/register')}
                    >
                      Register
                    </a>
                  </div>
                </div>
              )}

              <form onSubmit={onCheckout} className="checkout-form">
                <h3>Delivery &amp; Payment Information</h3>

                <div className="checkout-field">
                  <label htmlFor="customerPhone">Contact Phone Number</label>
                  <input
                    id="customerPhone"
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => onCustomerPhoneChange(e.target.value)}
                    placeholder="e.g. 0803 663 9924"
                    required
                  />
                </div>

                <div className="checkout-field">
                  <label htmlFor="deliveryAddress">Delivery Address</label>
                  <textarea
                    id="deliveryAddress"
                    value={deliveryAddress}
                    onChange={(e) => onDeliveryAddressChange(e.target.value)}
                    placeholder="Street address, landmark, city, and state"
                    required
                  />
                </div>

                <div className="checkout-field">
                  <span className="checkout-field-label">Payment Method</span>
                  <div className="payment-method-grid">
                    {PAYMENT_OPTIONS.map((option) => (
                      <button
                        type="button"
                        key={option.id}
                        className={`payment-option-btn${
                          paymentMethod === option.id ? ' active' : ''
                        }`}
                        onClick={() => onPaymentMethodChange(option.id)}
                      >
                        <strong>{option.label}</strong>
                        <span>{option.hint}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {paymentMethod === 'bank_transfer' && (
                  <div className="payment-panel">
                    <div className="bank-details-card">
                      <p className="bank-details-title">Amaks Perfumery Bank Details</p>
                      <div className="bank-details-row">
                        <span>Bank:</span>
                        <strong>Zenith Bank</strong>
                      </div>
                      <div className="bank-details-row">
                        <span>Account Name:</span>
                        <strong>Amaks Perfumery</strong>
                      </div>
                      <div className="bank-details-row">
                        <span>Account No:</span>
                        <div className="bank-copy-group">
                          <strong>0123456789</strong>
                          <button
                            type="button"
                            className="copy-acct-btn"
                            onClick={handleCopyAccount}
                          >
                            {copiedAccount ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="checkout-field">
                      <label htmlFor="transferPayerName">Sender / Account Name</label>
                      <input
                        id="transferPayerName"
                        type="text"
                        value={payerName}
                        onChange={(e) => onPayerNameChange(e.target.value)}
                        placeholder="Name on the bank account used"
                        required
                      />
                    </div>

                    <div className="checkout-field">
                      <label htmlFor="paymentReference">
                        Transfer Reference (Optional)
                      </label>
                      <input
                        id="paymentReference"
                        type="text"
                        value={paymentReference}
                        onChange={(e) => onPaymentReferenceChange(e.target.value)}
                        placeholder="Transaction or session reference"
                      />
                    </div>
                  </div>
                )}

                {paymentMethod === 'card' && (
                  <div className="payment-panel">
                    {user?.card_last4 && (
                      <p className="saved-card-hint">
                        Saved card on profile: {user.card_brand || 'Card'} ending in ••••{' '}
                        {user.card_last4} (re-enter to confirm CVV)
                      </p>
                    )}

                    <div className="checkout-field">
                      <label htmlFor="cardHolderName">Cardholder Name</label>
                      <input
                        id="cardHolderName"
                        type="text"
                        value={payerName}
                        onChange={(e) => onPayerNameChange(e.target.value)}
                        placeholder="Full name printed on card"
                        required
                      />
                    </div>

                    <div className="checkout-field">
                      <label htmlFor="cardNumber">Card Number</label>
                      <input
                        id="cardNumber"
                        type="text"
                        inputMode="numeric"
                        autoComplete="cc-number"
                        value={cardDetails.cardNumber}
                        onChange={(e) =>
                          onCardDetailsChange({
                            ...cardDetails,
                            cardNumber: formatCardNumber(e.target.value)
                          })
                        }
                        placeholder="0000 0000 0000 0000"
                        required
                      />
                    </div>

                    <div className="checkout-row-two">
                      <div className="checkout-field">
                        <label htmlFor="cardExpiry">Expiry (MM/YY)</label>
                        <input
                          id="cardExpiry"
                          type="text"
                          inputMode="numeric"
                          autoComplete="cc-exp"
                          value={cardDetails.expiry}
                          onChange={(e) =>
                            onCardDetailsChange({
                              ...cardDetails,
                              expiry: formatExpiry(e.target.value)
                            })
                          }
                          placeholder="MM/YY"
                          required
                        />
                      </div>

                      <div className="checkout-field">
                        <label htmlFor="cardCvv">CVV</label>
                        <input
                          id="cardCvv"
                          type="password"
                          inputMode="numeric"
                          maxLength={4}
                          autoComplete="cc-csc"
                          value={cardDetails.cvv}
                          onChange={(e) =>
                            onCardDetailsChange({
                              ...cardDetails,
                              cvv: e.target.value.replace(/\D/g, '').slice(0, 4)
                            })
                          }
                          placeholder="123"
                          required
                        />
                      </div>
                    </div>
                  </div>
                )}

                {paymentMethod === 'pay_on_delivery' && (
                  <div className="payment-panel">
                    <p className="pod-note">
                      Pay via cash or mobile POS when your fragrance order arrives at your delivery address.
                    </p>
                  </div>
                )}

                {user && user.role !== 'admin' && (
                  <label className="save-profile-check">
                    <input
                      type="checkbox"
                      checked={savePaymentProfile}
                      onChange={(e) => onSavePaymentProfileChange(e.target.checked)}
                    />
                    <span>Save delivery &amp; payment details for future orders</span>
                  </label>
                )}

                <button
                  type="submit"
                  className="checkout-submit-btn"
                  disabled={checkoutLoading}
                >
                  {checkoutLoading
                    ? 'Processing Order...'
                    : `Place Order • ${formatNaira(cartTotal)}`}
                </button>
              </form>

              <a
                className="whatsapp-order-btn"
                target="_blank"
                rel="noreferrer"
                href={`https://wa.me/2348036639924?text=${whatsappText}`}
              >
                Or Order via WhatsApp
              </a>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
