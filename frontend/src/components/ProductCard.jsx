import { useState } from 'react';
import { formatNaira, getEffectivePrice } from '../utils/pricing';

export default function ProductCard({
  product,
  user,
  onSelectProduct,
  onAddToCart
}) {
  const [imageError, setImageError] = useState(false);
  const unitPrice = getEffectivePrice(product, user);
  const stock = Number(product.stock_quantity ?? 0);
  const inStock = stock > 0;

  return (
    <article className="product-card">
      <div className="product-image">
        {product.image_url && !imageError ? (
          <img
            src={product.image_url}
            alt={product.name}
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="product-placeholder">
            <span>{product.brand || 'AMAKS'}</span>
            <small>{product.category_name || 'Fragrance'}</small>
          </div>
        )}
      </div>

      <div className="product-card-body">
        <div className="product-meta-row">
          <span className="product-category-pill">
            {product.category_name || 'Fragrance'}
          </span>
          <span className={`product-stock-pill ${inStock ? 'in' : 'out'}`}>
            {inStock ? `${stock} in stock` : 'Out of stock'}
          </span>
        </div>

        <h3>{product.name}</h3>
        <p className="product-description">{product.description}</p>

        <div className="product-price-row">
          <h4>{formatNaira(unitPrice)}</h4>
          {product.size && <span className="product-size">{product.size}</span>}
        </div>

        <div className="product-actions">
          <button
            type="button"
            className="view-btn"
            onClick={() => onSelectProduct(product)}
          >
            View Details
          </button>

          <button
            type="button"
            className="add-cart-btn"
            disabled={!inStock}
            onClick={() => onAddToCart(product)}
          >
            {inStock ? 'Add to Cart' : 'Sold Out'}
          </button>
        </div>
      </div>
    </article>
  );
}
