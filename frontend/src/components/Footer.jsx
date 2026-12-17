export default function Footer() {
  return (
    <footer id="contact" className="amaks-footer">
      <div className="footer-inner">
        <div className="footer-col">
          <h3>AMAKS PERFUMERY</h3>
          <p>Discover scents that define you. Curated retail &amp; wholesale fragrances crafted for lasting impressions.</p>
        </div>

        <div className="footer-col">
          <h4>Quick Links</h4>
          <a href="#home">Home</a>
          <a href="#categories">Collections</a>
          <a href="#shop">Shop All</a>
        </div>

        <div className="footer-col">
          <h4>Contact Us</h4>
          <p>WhatsApp: 08036639924</p>
          <p>Email: amaksperfumery@gmail.com</p>
        </div>
      </div>

      <div className="footer-bottom">
        <p>© {new Date().getFullYear()} Amaks Perfumery. All rights reserved.</p>
      </div>
    </footer>
  );
}
