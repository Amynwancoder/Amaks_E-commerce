import { useState } from 'react';
import { formatNaira, getEffectivePrice } from '../utils/pricing';
import {
  getFallbackProductImage,
  resolveProductImage
} from '../utils/productImage';

export default function ProductCard({
  product,
  user,
  onSelectProduct,
  onAddToCart
}) {
  const [failedSrc, setFailedSrc] = useState('');
  const unitPrice = getEffectivePrice(product, user);
  const stock = Number(product.stock_quantity ?? 0);
  const inStock = stock > 0;

  const preferredSrc = resolveProductImage(product);
  const fallbackSrc = getFallbackProductImage(product);
  const imageSrc = failedSrc === preferredSrc ? fallbackSrc : preferredSrc;

  return (
    <article className="product-card">
      <div className="product-image">
        <img
          src={imageSrc}
          alt={product.name}
          onError={() => setFailedSrc(imageSrc)}
        />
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
