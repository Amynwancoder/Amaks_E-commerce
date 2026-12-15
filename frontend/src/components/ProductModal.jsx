import { formatNaira, getEffectivePrice } from '../utils/pricing';

export default function ProductModal({ product, user, onClose, onAddToCart }) {
  if (!product) return null;

  const unitPrice = getEffectivePrice(product, user);

  return (
    <div className="product-modal">
      <div className="product-modal-content">
        <button className="modal-close" onClick={onClose}>
          ✕
        </button>

        {product.image_url && (
          <img src={product.image_url} alt={product.name} />
        )}

        <h2>{product.name}</h2>
        <p>{product.description}</p>
        <p>Category: {product.category_name}</p>
        <p>Size: {product.size || 'Not specified'}</p>
        <h3>{formatNaira(unitPrice)}</h3>

        <button
          className="add-cart-btn"
          onClick={() => {
            onAddToCart(product);
            onClose();
          }}
        >
          Add to Cart
        </button>
      </div>
    </div>
  );
}
