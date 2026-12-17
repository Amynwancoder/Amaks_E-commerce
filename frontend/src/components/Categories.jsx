const CATEGORY_CARDS = [
  { name: 'For Her', icon: '🌸', color: 'pink', desc: 'Beautiful feminine fragrances' },
  { name: 'For Him', icon: '🕴️', color: 'lavender', desc: 'Bold and captivating scents' },
  { name: 'Unisex', icon: '✨', color: 'peach', desc: 'Fragrances for everyone' },
  { name: 'Perfume Oils', icon: '💧', color: 'sage', desc: 'Quality concentrated scents' },
  { name: 'Body Mists', icon: '🌺', color: 'yellow', desc: 'Freshness for every day' },
  { name: 'Gift Sets', icon: '🎁', color: 'blue', desc: 'Thoughtful fragrance gifts' }
];

export default function Categories({ selectedCategory, onSelectCategory }) {
  return (
    <section className="categories" id="categories">
      <div className="section-container">
        <p className="eyebrow">CURATED CATEGORIES</p>
        <h2>Explore Our Collections</h2>
        <p className="section-subtitle">Find your signature scent across six distinct fragrance families.</p>
        <div className="category-grid">
          {CATEGORY_CARDS.map((category) => {
            const isActive =
              selectedCategory?.toLowerCase() === category.name.toLowerCase();
            return (
              <button
                type="button"
                className={`category-card ${category.color}${isActive ? ' active' : ''}`}
                key={category.name}
                onClick={() => {
                  onSelectCategory(category.name);
                  document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                <span className="category-icon" aria-hidden="true">
                  {category.icon}
                </span>
                <h3>{category.name}</h3>
                <p>{category.desc}</p>
                <strong>{isActive ? 'Selected ✓' : 'Explore Collection →'}</strong>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
