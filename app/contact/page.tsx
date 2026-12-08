import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function ContactPage() {
  return (
    <div className="contact-page">
      <Header />
      <main className="main">
      
          <div className="page-title">
            <div className="heading">
              <div className="container">
                <div className="row d-flex justify-content-center text-center">
                  <div className="col-lg-8">
                    <h1 className="heading-title">Contact</h1>
                    <p className="mb-0">How to reach us, book a visit and get help in an emergency.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <section id="contact" className="contact section">
            <div className="container">
              <div className="row g-4">
                <div className="col-md-6">
                  <div className="contact-info-item h-100">
                    <div className="info-icon"><i className="bi bi-exclamation-triangle"></i></div>
                    <div className="info-content">
                      <h3>Emergency</h3>
                      <p>Call 999 or come straight to Accident and Emergency, open 24 hours.</p>
                    </div>
                  </div>
                </div>
                <div className="col-md-6">
                  <div className="contact-info-item h-100">
                    <div className="info-icon"><i className="bi bi-calendar-check"></i></div>
                    <div className="info-content">
                      <h3>Appointments</h3>
                      <p><a href="/appointment">Book online</a> at any time. Doctors&apos; visiting hours are shown as free slots when you book.</p>
                    </div>
                  </div>
                </div>
                <div className="col-md-6">
                  <div className="contact-info-item h-100">
                    <div className="info-icon"><i className="bi bi-person-circle"></i></div>
                    <div className="info-content">
                      <h3>Your account</h3>
                      <p><a href="/login">Sign in</a> to see appointments, prescriptions, lab reports and notifications.</p>
                    </div>
                  </div>
                </div>
                <div className="col-md-6">
                  <div className="contact-info-item h-100">
                    <div className="info-icon"><i className="bi bi-geo-alt"></i></div>
                    <div className="info-content">
                      <h3>Location</h3>
                      <p>Dhaka, Bangladesh</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

        </main>
      <Footer />
    </div>
  );
}
