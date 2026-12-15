import { formatNaira, getEffectivePrice } from '../utils/pricing';

export default function CartDrawer({
  cart,
  user,
  cartTotal,
  deliveryAddress,
  checkoutMessage,
  checkoutLoading,
  onClose,
  onChangeQuantity,
  onRemoveItem,
  onDeliveryAddressChange,
  onCheckout
}) {
  const whatsappText = encodeURIComponent(
    `Hello Amaks Perfumery, I want to order:\n${cart
      .map((item) => {
        const unitPrice = getEffectivePrice(item, user);
        return `${item.name} x ${item.quantity} = ${formatNaira(
          unitPrice * item.quantity
        )}`;
      })
      .join('\n')}\nTotal: ${formatNaira(cartTotal)}`
  );

  return (
    <section className="shopping-cart" id="shopping-cart">
      <div className="cart-heading">
        <h2>Your Shopping Cart</h2>
        <button onClick={onClose}>Close ✕</button>
      </div>

      {cart.length === 0 ? (
        <p>Your cart is empty. Explore our fragrances!</p>
      ) : (
        <>
          {cart.map((item) => {
            const unitPrice = getEffectivePrice(item, user);
            return (
              <div className="cart-item" key={item.id}>
                <div>
                  <h3>{item.name}</h3>
                  <p>{formatNaira(unitPrice)}</p>

                  <div className="quantity-controls">
                    <button onClick={() => onChangeQuantity(item.id, -1)}>
                      −
                    </button>
                    <span>{item.quantity}</span>
                    <button onClick={() => onChangeQuantity(item.id, 1)}>
                      +
                    </button>
                  </div>
                </div>

                <button onClick={() => onRemoveItem(item.id)}>Remove</button>
              </div>
            );
          })}

          <h3>Cart Total: {formatNaira(cartTotal)}</h3>

          <form onSubmit={onCheckout} className="checkout-form">
            <h3>Delivery Details</h3>

            <label htmlFor="deliveryAddress">Delivery Address</label>

            <textarea
              id="deliveryAddress"
              value={deliveryAddress}
              onChange={(e) => onDeliveryAddressChange(e.target.value)}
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
            href={`https://wa.me/2348036639924?text=${whatsappText}`}
          >
            Proceed to Order on WhatsApp
          </a>
        </>
      )}
    </section>
  );
}
