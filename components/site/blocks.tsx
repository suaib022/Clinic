import { FAQS, SERVICES, SITE, STEPS, TICKER, type Service } from '@/lib/site/content';

export function Eyebrow({ children, light = false }: { children: React.ReactNode; light?: boolean }) {
  return (
    <span className={`md-eyebrow${light ? ' is-light' : ''}`}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" /></svg>
      {children}
    </span>
  );
}

export function SectionHead({ eyebrow, title, text, light = false }: { eyebrow: string; title: React.ReactNode; text?: string; light?: boolean }) {
  return (
    <div className="md-head">
      <div>
        <Eyebrow light={light}>{eyebrow}</Eyebrow>
        <h2>{title}</h2>
      </div>
      {text && <p>{text}</p>}
    </div>
  );
}

export function DotLink({ href, children, solid = true, light = false }: { href: string; children: React.ReactNode; solid?: boolean; light?: boolean }) {
  return (
    <a href={href} className={`md-btn${solid ? '' : ' is-ghost'}${light ? ' is-light' : ''}`}>
      <span>{children}</span><i aria-hidden="true" />
    </a>
  );
}

export function ServiceCard({ s }: { s: Service }) {
  return (
    <article className="md-svc">
      <a href={`/services/${s.slug}`} className="md-svc-img"><img src={s.img} alt={s.name} loading="lazy" /></a>
      <div className="md-svc-body">
        <h3>{s.name}</h3>
        <p>{s.short}</p>
        <DotLink href={`/services/${s.slug}`}>View details</DotLink>
      </div>
    </article>
  );
}

export function ServiceGrid({ items = SERVICES, light = false }: { items?: Service[]; light?: boolean }) {
  return <div className={`md-svc-grid${light ? ' is-light' : ''}`}>{items.map((s) => <ServiceCard key={s.slug} s={s} />)}</div>;
}

export function StepsSection({ title = 'Your visit in four clear steps', light = false }: { title?: string; light?: boolean }) {
  return (
    <section className={`md-sec ${light ? 'md-sec-mist' : 'md-sec-dark'}`}>
      <div className="md-wrap">
        <SectionHead light={!light} eyebrow="How it works" title={title} text="From the first call to follow up care, you always know what happens next." />
        <div className="md-steps">
          {STEPS.map((st, i) => (
            <div key={st.title} className="md-step">
              <span>{String(i + 1).padStart(2, '0')}</span>
              <h4>{st.title}</h4>
              <p>{st.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FaqSection({ title = 'Everything you need to know', text = 'Clear answers about appointments, insurance, and what to expect on your visit.', tinted = false }: { title?: string; text?: string; tinted?: boolean }) {
  return (
    <section id="faq" className={`md-sec${tinted ? ' md-sec-mist' : ''}`}>
      <div className="md-wrap md-faq">
        <div>
          <Eyebrow>FAQ</Eyebrow>
          <h2>{title}</h2>
          <p>{text}</p>
        </div>
        <div className="md-faq-list">
          {FAQS.map((f) => (
            <details key={f.q}>
              <summary>{f.q}<i aria-hidden="true" /></summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CtaBanner({ title = 'Start your next chapter of better health.', text = 'Tell us what you need and our care team will find a time that works for you, usually within one working day.' }: { title?: string; text?: string }) {
  return (
    <section className="md-cta">
      <div className="md-cta-inner">
        <Eyebrow>Book your visit</Eyebrow>
        <h2>{title}</h2>
        <p>{text}</p>
        <div className="md-cta-actions">
          <a href="/appointment" className="md-btn is-light"><span>Book appointment</span><i aria-hidden="true" /></a>
          <a href={SITE.phoneHref} className="md-btn"><span>Call {SITE.phone}</span><i aria-hidden="true" /></a>
        </div>
      </div>
    </section>
  );
}

export function Ticker() {
  const items = [...TICKER, ...TICKER, ...TICKER, ...TICKER];
  return (
    <div className="cl-ticker" aria-hidden="true">
      <div className="cl-ticker-track">{items.map((t, i) => <span key={i}><b>&#9733;</b>{t}</span>)}</div>
    </div>
  );
}

export function DoctorCard({ doc, sub }: { doc: any; sub?: string | null }) {
  return (
    <article className="md-doc">
      <a href={`/doctors/${doc.id}`} className="md-doc-img">
        <img src={doc.image_url || '/assets/img/person/person-m-3.webp'} alt={doc.name} loading="lazy" />
      </a>
      <div className="md-doc-body">
        {doc.designation && <span className="md-tag">{doc.designation}</span>}
        <h4>{doc.name}</h4>
        <p>{doc.hospital || sub || ''}</p>
        <a href={`/doctors/${doc.id}`} className="md-doc-foot"><span>Book a visit</span><i className="bi bi-arrow-right" /></a>
      </div>
    </article>
  );
}
