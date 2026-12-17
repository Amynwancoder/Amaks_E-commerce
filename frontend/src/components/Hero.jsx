import collectionHeroImg from '../assets/collection-hero.jpg';

export default function Hero() {
  return (
    <section className="hero" id="home">
      <div className="hero-inner">
        <div className="hero-content">
          <p className="eyebrow">YOUR SCENT. YOUR STATEMENT.</p>
          <h1>
            Discover Scents<br />That <span>Define You.</span>
          </h1>
          <p className="hero-text">
            Explore captivating fragrances for every mood, moment and
            personality. Shop retail or buy wholesale at Amaks Perfumery.
          </p>
          <div className="hero-buttons">
            <a href="#shop" className="shop-btn">
              Shop Collection
            </a>
            <a href="#categories" className="wholesale-btn">
              Explore Collections
            </a>
          </div>
        </div>

        <div className="hero-visual">
          <div className="hero-image-frame">
            <img
              src={collectionHeroImg}
              alt="Amaks Perfumery fragrance collection"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
