const TICKER = ['24/7 Emergency Care', 'Same Day Reports', 'Specialist Doctors', 'Online Appointments', 'Home Sample Collection'];

export default function Footer() {
  const items = [...TICKER, ...TICKER, ...TICKER, ...TICKER];
  return (
    <footer id="footer" className="footer cl-ftr position-relative">
      <div className="cl-ticker" aria-hidden="true">
        <div className="cl-ticker-track">
          {items.map((t, i) => (
            <span key={i}><b>&#9733;</b>{t}</span>
          ))}
        </div>
      </div>

      <div className="cl-ftr-wrap">
        <div className="cl-ftr-top">
          <a href="/" className="logo cl-ftr-logo"><span className="sitename">Clinic</span></a>
          <div className="cl-ftr-contact">
            <a href="tel:+15559876543">+1 (555) 987-6543</a>
            <a href="mailto:hello@clinic.com">hello@clinic.com</a>
          </div>
        </div>

        <div className="cl-ftr-mid">
          <div className="cl-ftr-cols">
            <div>
              <h6>Explore</h6>
              <a href="/about">About</a>
              <a href="/services">Services</a>
              <a href="/doctors">Doctors</a>
              <a href="/departments">Departments</a>
            </div>
            <div>
              <h6>Patients</h6>
              <a href="/appointment">Book a visit</a>
              <a href="/contact">Contact</a>
              <a href="/login">Patient login</a>
            </div>
          </div>

          <div className="cl-ftr-card">
            <h3>Ready for your visit?</h3>
            <p>Pick a doctor, choose a time and we&apos;ll take care of the rest.</p>
            <a href="/appointment" className="cl-hdr-cta"><span>Book appointment</span><i aria-hidden="true" /></a>
          </div>
        </div>

        <div className="cl-ftr-social-row">
          <div className="cl-ftr-social">
            <a href="#" aria-label="Instagram"><i className="bi bi-instagram" /></a>
            <a href="#" aria-label="YouTube"><i className="bi bi-youtube" /></a>
            <a href="#" aria-label="WhatsApp"><i className="bi bi-whatsapp" /></a>
            <a href="#" aria-label="Facebook"><i className="bi bi-facebook" /></a>
          </div>
          <address>123 Creative Boulevard, Design District, NY 10012</address>
        </div>

        <div className="cl-ftr-bottom">
          <p>&copy; {new Date().getFullYear()} Clinic. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
