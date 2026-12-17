import { formatNaira, getEffectivePrice } from '../utils/pricing';
import {
  getFallbackProductImage,
  resolveProductImage
} from '../utils/productImage';

export default function ProductModal({ product, user, onClose, onAddToCart }) {
  if (!product) return null;

  const unitPrice = getEffectivePrice(product, user);
  const stock = Number(product.stock_quantity ?? 0);
  const inStock = stock > 0;
  const imageSrc = resolveProductImage(product);
  const fallbackSrc = getFallbackProductImage(product);

  return (
    <div
      className="product-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="product-modal-content">
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          aria-label="Close product details"
        >
          ✕
        </button>

        <div className="modal-image-wrap">
          <img
            src={imageSrc}
            alt={product.name}
            onError={(e) => {
              if (e.currentTarget.src !== fallbackSrc) {
                e.currentTarget.src = fallbackSrc;
              }
            }}
          />
        </div>

        <div className="modal-details">
          <span className="product-category-pill">
            {product.category_name || 'Fragrance'}
          </span>
          <h2 id="product-modal-title">{product.name}</h2>
          <p className="modal-description">{product.description}</p>

          <div className="modal-specs">
            <div>
              <span>Brand</span>
              <strong>{product.brand || 'Amaks Perfumery'}</strong>
            </div>
            <div>
              <span>Size</span>
              <strong>{product.size || 'Standard'}</strong>
            </div>
            <div>
              <span>Availability</span>
              <strong>{inStock ? `${stock} available` : 'Out of stock'}</strong>
            </div>
          </div>

          <h3 className="modal-price">{formatNaira(unitPrice)}</h3>

          <button
            type="button"
            className="add-cart-btn modal-add-btn"
            disabled={!inStock}
            onClick={() => {
              onAddToCart(product);
              onClose();
            }}
          >
            {inStock ? 'Add to Cart' : 'Out of Stock'}
          </button>
        </div>
      </div>
    </div>
  );
}
