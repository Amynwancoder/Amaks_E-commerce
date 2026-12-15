const CATEGORY_CARDS = [
  { name: 'For Her', icon: '🌸', color: 'pink', desc: 'Beautiful feminine fragrances' },
  { name: 'For Him', icon: '🕴️', color: 'lavender', desc: 'Bold and captivating scents' },
  { name: 'Unisex', icon: '✨', color: 'peach', desc: 'Fragrances for everyone' },
  { name: 'Perfume Oils', icon: '💧', color: 'sage', desc: 'Quality concentrated scents' },
  { name: 'Body Mists', icon: '🌺', color: 'yellow', desc: 'Freshness for every day' },
  { name: 'Gift Sets', icon: '🎁', color: 'blue', desc: 'Thoughtful fragrance gifts' }
];

export default function Categories({ onSelectCategory }) {
  return (
    <section className="categories" id="categories">
      <h2>Explore Our Collections</h2>
      <p>Find your signature scent.</p>
      <div className="category-grid">
        {CATEGORY_CARDS.map((category) => (
          <button
            type="button"
            className={`category-card ${category.color}`}
            key={category.name}
            onClick={() => {
              onSelectCategory(category.name);
              document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            <span>{category.icon}</span>
            <h3>{category.name}</h3>
            <p>{category.desc}</p>
            <strong>Explore Collection →</strong>
          </button>
        ))}
      </div>
    </section>
  );
}
