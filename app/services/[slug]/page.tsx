import { notFound } from "next/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { createClient } from "@/lib/supabase/server";
import { CtaBanner, DotLink, Eyebrow, SectionHead, ServiceGrid, StepsSection } from "@/components/site/blocks";
import { SERVICES, SITE } from "@/lib/site/content";

export function generateStaticParams() {
  return SERVICES.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const s = SERVICES.find((x) => x.slug === slug);
  return { title: s ? `${s.name} Department` : 'Service' };
}

export default async function ServiceDetail({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const idx = SERVICES.findIndex((x) => x.slug === slug);
  if (idx < 0) notFound();
  const s = SERVICES[idx];

  // Real lead specialist: first doctor whose designation matches this department.
  const supabase = await createClient();
  const { data: lead } = await supabase.from('legacy_doctors').select('id, name, designation, image_url, hospital')
    .ilike('designation', `%${s.leadKeyword}%`).limit(1).maybeSingle();
  const others = [1, 2, 3].map((n) => SERVICES[(idx + n) % SERVICES.length]);

  return (
    <div className="services-page md-page">
      <Header />
      <main className="main">
        <section className="md-svc-hero" style={{ backgroundImage: `url('${s.img}')` }}>
          <div className="md-banner-shade" />
          <div className="md-wrap">
            <Eyebrow>Department</Eyebrow>
            <h1>{s.name}</h1>
          </div>
        </section>

        <section className="md-sec">
          <div className="md-wrap md-detail">
            <article className="md-prose">
              <h3>Overview</h3><p>{s.overview}</p>
              <h3>What we treat</h3><ul>{s.treat.map((t) => <li key={t}>{t}</li>)}</ul>
              <h3>What to expect</h3><p>{s.expect}</p>
              <h3>Our approach</h3><p>{s.approach}</p>
              <h3>Related care</h3><p>{s.tech}</p>
              <h3>Who should visit</h3><ul>{s.who.map((t) => <li key={t}>{t}</li>)}</ul>
              <h3>Fees and payment</h3><p>Each doctor&apos;s consultation fee is shown when you book. Pay online through SSLCommerz or in cash at the hospital counter. Ask at reception about test and procedure prices.</p>
              <DotLink href="/services" solid={false}>All services</DotLink>
            </article>

            <aside className="md-side">
              <h3>Plan your visit</h3>
              <div className="md-info"><span className="md-ico"><i className="bi bi-clock" /></span><div><small>Opening hours</small><b>{s.hours}</b></div></div>
              <div className="md-info"><span className="md-ico"><i className="bi bi-geo-alt" /></span><div><small>Location</small><b>{SITE.address}</b></div></div>
              <div className="md-info"><span className="md-ico"><i className="bi bi-telephone" /></span><div><small>Emergency</small><b>{SITE.emergency}</b></div></div>
              <a href="/appointment" className="md-btn is-block"><span>Book appointment</span><i aria-hidden="true" /></a>
              {lead && (
                <article className="md-doc md-doc-side">
                  <a href={`/doctors/${lead.id}`} className="md-doc-img"><img src={lead.image_url || '/assets/img/doctors/male-1.svg'} alt={lead.name} /></a>
                  <div className="md-doc-body">
                    {lead.designation && <span className="md-tag">{lead.designation}</span>}
                    <h4>{lead.name}</h4>
                    <p>{lead.hospital || ''}</p>
                    <a href={`/doctors/${lead.id}`} className="md-doc-foot"><span>Book a visit</span><i className="bi bi-arrow-right" /></a>
                  </div>
                </article>
              )}
            </aside>
          </div>
        </section>

        {lead && (
          <section className="md-sec md-sec-mist">
            <div className="md-wrap md-lead-doc">
              <article className="md-doc">
                <a href={`/doctors/${lead.id}`} className="md-doc-img"><img src={lead.image_url || '/assets/img/doctors/male-1.svg'} alt={lead.name} /></a>
                <div className="md-doc-body">
                  {lead.designation && <span className="md-tag">{lead.designation}</span>}
                  <h4>{lead.name}</h4>
                  <p>{lead.hospital || ''}</p>
                  <a href={`/doctors/${lead.id}`} className="md-doc-foot"><span>Book a visit</span><i className="bi bi-arrow-right" /></a>
                </div>
              </article>
              <div>
                <Eyebrow>Our specialist</Eyebrow>
                <h2>Meet a specialist from this department</h2>
                <p>{lead.name} is part of our {s.name.toLowerCase()} team. Book a visit to discuss your care directly with a specialist.</p>
                <div className="md-actions"><DotLink href={`/doctors/${lead.id}`}>Book with this team</DotLink><DotLink href="/doctors" solid={false}>All doctors</DotLink></div>
              </div>
            </div>
          </section>
        )}

        <section className="md-sec">
          <div className="md-wrap">
            <SectionHead eyebrow="Why choose us" title={<>What sets this<br />department apart</>} text="What you can count on when you visit." />
            <div className="md-features">
              {s.why.map((w) => (
                <div key={w.title} className="md-feature">
                  <span className="md-ico"><i className={`bi ${w.icon}`} /></span>
                  <h4>{w.title}</h4>
                  <p>{w.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <StepsSection title="Your visit, step by step" />

        <section className="md-sec">
          <div className="md-wrap">
            <SectionHead eyebrow="More care" title={<>Explore other<br />departments</>} text="Specialist teams that often work together with this department on your care." />
            <ServiceGrid items={others} light />
          </div>
        </section>

        <CtaBanner />
      </main>
      <Footer />
    </div>
  );
}
