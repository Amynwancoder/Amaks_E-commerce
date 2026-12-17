import ProductCard from './ProductCard';

export default function ProductGrid({
  products,
  user,
  loading,
  error,
  selectedCategory,
  onClearCategory,
  onSelectProduct,
  onAddToCart
}) {
  return (
    <section className="featured-products" id="shop">
      <div className="section-container">
        <div className="section-heading">
          <div>
            <p className="eyebrow">OUR SELECTION</p>
            <h2>Featured Fragrances</h2>
            <p className="section-subtitle">
              Discover our curated retail and wholesale fragrance picks.
            </p>
          </div>

          {selectedCategory && (
            <div className="filter-heading">
              <span>Showing: <strong>{selectedCategory}</strong></span>
              <button type="button" onClick={onClearCategory}>
                View All Products
              </button>
            </div>
          )}
        </div>

        {loading && <p className="status-text">Loading our fragrances...</p>}
        {error && <p className="auth-error">{error}</p>}

        <div className="product-grid">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              user={user}
              onSelectProduct={onSelectProduct}
              onAddToCart={onAddToCart}
            />
          ))}
        </div>

        {!loading && !error && products.length === 0 && (
          <p className="status-text">No products available in this collection yet.</p>
        )}
      </div>
    </section>
  );
}
