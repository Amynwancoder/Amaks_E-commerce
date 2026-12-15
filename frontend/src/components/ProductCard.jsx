import { formatNaira, getEffectivePrice } from '../utils/pricing';

export default function ProductCard({
  product,
  user,
  onSelectProduct,
  onAddToCart
}) {
  const unitPrice = getEffectivePrice(product, user);

  return (
    <div className="product-card">
      <div className="product-image">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            onError={(e) => {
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

      <h4>{formatNaira(unitPrice)}</h4>

      <div className="product-actions">
        <button className="view-btn" onClick={() => onSelectProduct(product)}>
          View Product
        </button>

        <button className="add-cart-btn" onClick={() => onAddToCart(product)}>
          Add to Cart
        </button>
      </div>
    </div>
  );
}
