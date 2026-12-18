import BrandMark from '@/components/BrandMark';
const TICKER = ['24/7 Emergency Care', 'Online Appointments', 'Specialist Doctors', 'Reports In Your Account', 'Live Queue'];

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
          <a href="/" className="logo cl-ftr-logo"><BrandMark light size={40} /></a>
          <div className="cl-ftr-contact">
            <a href="tel:999">Emergency: 999</a>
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
          <address>Dhaka, Bangladesh</address>
        </div>

        <div className="cl-ftr-bottom">
          <p>&copy; {new Date().getFullYear()} Clinic. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
