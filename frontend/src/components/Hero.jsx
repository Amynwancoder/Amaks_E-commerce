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
          <div className="hero-highlights">
            <span>Authentic Fragrances</span>
            <span>Retail &amp; Wholesale</span>
            <span>Nationwide Delivery</span>
          </div>
        </div>

        <div className="hero-visual">
          <div className="hero-image-frame">
            <img
              src={collectionHeroImg}
              alt="Amaks Perfumery curated collection of Eau de Parfum bottles, perfume oils, body mists, and luxury gift box"
            />
            <div className="hero-image-caption">
              <strong>Signature Collection</strong>
              <span>Eau de Parfum &bull; Perfume Oils &bull; Body Mists &bull; Gift Sets</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
