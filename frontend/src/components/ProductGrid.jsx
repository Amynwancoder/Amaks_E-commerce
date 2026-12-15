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
      <div className="section-heading">
        <p className="eyebrow">OUR SELECTION</p>
        <h2>Featured Fragrances</h2>
        <p>Discover some of our popular fragrance picks.</p>
      </div>

      {loading && <p>Loading our fragrances...</p>}
      {error && <p>{error}</p>}

      {selectedCategory && (
        <div className="filter-heading">
          <h3>{selectedCategory} Collection</h3>
          <button onClick={onClearCategory}>View All Products</button>
        </div>
      )}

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
        <p>No products available yet.</p>
      )}
    </section>
  );
}
