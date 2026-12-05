import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { createClient } from "@/lib/supabase/server";
import { formatRating } from "@/lib/feedback/stats";
import { CtaBanner, DotLink, Eyebrow, FaqSection, SectionHead, ServiceGrid } from "@/components/site/blocks";
import { FEATURES, SCOPE, SCREENINGS, SERVICES, STATS, TESTIMONIALS } from "@/lib/site/content";

export default async function IndexPage() {
  const supabase = await createClient();
  const { data: doctors } = await supabase.from('legacy_doctors').select('*').limit(6);
  // Real, aggregate-only ratings from the public RPC. Doctors with no reviews show no rating block.
  const { data: ratingRows } = await supabase.rpc('public_doctor_ratings');
  const ratingByDoctor = new Map((ratingRows ?? []).map((r: any) => [r.doctor_user_id, r]));
  const marquee = [...SERVICES, ...SERVICES];
  const quotes = [...TESTIMONIALS, ...TESTIMONIALS];

  return (
    <div className="index-page md-page">
      <Header />
      <main className="main">
        {/* Hero */}
        <section className="md-hero">
          <img className="md-hero-photo" src="/assets/img/health/hero-doctor.jpg" alt="" />
          <div className="md-wrap md-hero-grid">
            <div className="md-hero-copy">
              <Eyebrow>Trusted hospital care</Eyebrow>
              <h1>Complete care for you and your family.</h1>
              <p>Specialist doctors, modern diagnostics, and 24/7 emergency care, all under one roof.</p>
              <DotLink href="/appointment">Book appointment</DotLink>
            </div>
            <aside className="md-hero-card">
              <div className="md-hero-card-top">
                <span className="md-stars" aria-hidden="true">{'★★★★★'}</span>
                <b>4.9</b>
              </div>
              <p>Clear answers, no waiting, and a team that truly listened to me.</p>
              <div className="md-hero-card-who">
                <img src="/assets/img/person/person-f-11.webp" alt="" />
                <div><strong>Jessica Miller</strong><span>Patient</span></div>
              </div>
            </aside>
          </div>
        </section>

        {/* About / philosophy */}
        <section className="md-sec">
          <div className="md-wrap">
            <SectionHead eyebrow="Our philosophy" title={<>Trusted care for every<br />stage of life.</>} text="At the heart of our hospital is a commitment to precision and comfort. We treat the whole person, with a focus on long term health." />
            <div className="md-about">
              <figure className="md-about-big">
                <img src="/assets/img/health/laboratory-3.webp" alt="Diagnostic suite" loading="lazy" />
                <figcaption>
                  <h4>Precise imaging, clear answers</h4>
                  <p>Our diagnostic suites pair high resolution MRI and CT with specialists who review every scan in person, so you leave with answers you can act on.</p>
                </figcaption>
              </figure>
              <figure className="md-about-side">
                <img src="/assets/img/health/consultation-4.webp" alt="Doctor consultation" loading="lazy" />
              </figure>
            </div>
          </div>
        </section>

        {/* Numbers */}
        <section className="md-sec md-numbers">
          <div className="md-wrap md-numbers-grid">
            <div>
              <Eyebrow>Our impact in numbers</Eyebrow>
              <h2>Care you<br />can measure.</h2>
            </div>
            <div className="md-stats">
              {STATS.map((s) => (
                <div key={s.label}><strong>{s.value}</strong><span>{s.label}</span></div>
              ))}
            </div>
          </div>
        </section>

        {/* Full bleed statement */}
        <section className="md-banner" style={{ backgroundImage: "url('/assets/img/health/surgery-2.webp')" }}>
          <div className="md-banner-shade" />
          <div className="md-wrap md-banner-in">
            <Eyebrow>Clinical and compassionate care</Eyebrow>
            <p>Every treatment we provide balances clinical precision with genuine compassion. By finding the root cause early, we protect your long term health and peace of mind.</p>
          </div>
        </section>

        {/* Features */}
        <section className="md-sec">
          <div className="md-wrap">
            <p className="md-lead">From your first consultation to follow up care at home, we keep every visit smooth, transparent, and free of stress.</p>
            <div className="md-features">
              {FEATURES.map((f) => (
                <div key={f.title} className="md-feature">
                  <span className="md-ico"><i className={`bi ${f.icon}`} /></span>
                  <h4>{f.title}</h4>
                  <p>{f.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Department photo strip */}
        <section className="md-strip" aria-label="Departments">
          <div className="md-strip-track">
            {marquee.map((s, i) => (
              <a key={i} href={`/services/${s.slug}`} className="md-strip-item">
                <img src={s.img} alt={s.name} loading="lazy" />
                <span>{s.name}</span>
              </a>
            ))}
          </div>
        </section>

        {/* Scope */}
        <section className="md-sec">
          <div className="md-wrap">
            <div className="md-head"><div><Eyebrow>Our scope</Eyebrow><h2>The scope of our care</h2></div></div>
            <div className="md-scope">
              <div className="md-scope-list">
                {SCOPE.map((s, i) => (
                  <details key={s.title} name="scope" open={i === 0}>
                    <summary><i className={`bi ${s.icon}`} />{s.title}</summary>
                    <p>{s.text}</p>
                  </details>
                ))}
              </div>
              <img className="md-scope-img" src="/assets/img/health/facilities-9.webp" alt="Our facilities" loading="lazy" />
            </div>
          </div>
        </section>

        {/* Services */}
        <section className="md-sec md-sec-dark">
          <div className="md-wrap">
            <SectionHead light eyebrow="Services" title={<>Exceptional care<br />for every need</>} text="A full range of specialist departments where medical expertise and modern technology come together for your health." />
            <ServiceGrid />
          </div>
        </section>

        {/* Screening */}
        <section className="md-sec">
          <div className="md-wrap">
            <SectionHead eyebrow="What we screen" title={<>Precise screening<br />for early answers</>} text="Four core screening programs, each run on site and reviewed by a specialist, so you get clear answers fast." />
            <div className="md-screens">
              {SCREENINGS.map((s) => (
                <div key={s.n} className="md-screen">
                  <div className="md-screen-top"><span>{s.n}</span><i className={`bi ${s.icon}`} /></div>
                  <h4>{s.title}</h4>
                  <p>{s.text}</p>
                  <div className="md-screen-foot"><span>{s.tag}</span><i className="bi bi-arrow-up-right" /></div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Doctors (real data) */}
        <section className="md-sec md-sec-mist">
          <div className="md-wrap">
            <SectionHead eyebrow="Our doctors" title="Expert hands. Caring minds." text="Senior specialists who combine advanced training with genuine attention to every patient, from the first visit to full recovery." />
            <div className="md-docs">
              {(doctors ?? []).map((doc: any) => {
                const rr: any = ratingByDoctor.get(doc.user_id);
                const label = rr ? formatRating(Number(rr.avg_rating), Number(rr.review_count)) : null;
                return (
                  <article key={doc.id} className="md-doc">
                    <a href={`/doctors/${doc.id}`} className="md-doc-img">
                      <img src={doc.image_url || '/assets/img/person/person-m-3.webp'} alt={doc.name} loading="lazy" />
                    </a>
                    <div className="md-doc-body">
                      {doc.designation && <span className="md-tag">{doc.designation}</span>}
                      <h4>{doc.name}</h4>
                      <p>{doc.hospital || label || ''}</p>
                      <a href={`/doctors/${doc.id}`} className="md-doc-foot"><span>Book a visit</span><i className="bi bi-arrow-right" /></a>
                    </div>
                  </article>
                );
              })}
            </div>
            <div className="md-center">
              <DotLink href="/doctors" solid={false}>Meet the full team</DotLink>
              <DotLink href="/appointment">Book appointment</DotLink>
            </div>
          </div>
        </section>

        {/* Testimonials */}
        <section className="md-sec md-sec-ink">
          <div className="md-wrap">
            <SectionHead light eyebrow="Testimonials" title={<>Trusted care.<br />Shared experiences.</>} text="Real stories from patients and families treated at our hospital." />
          </div>
          <div className="md-quotes">
            <div className="md-quotes-track">
              {quotes.map((t, i) => (
                <figure key={i} className="md-quote">
                  <i className="bi bi-quote" />
                  <blockquote>{t.quote}</blockquote>
                  <figcaption><img src={t.img} alt="" /><div><strong>{t.name}</strong><span>{t.role}</span></div></figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        <FaqSection />
        <CtaBanner />
      </main>
      <Footer />
    </div>
  );
}
