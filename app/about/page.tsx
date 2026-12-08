import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { createClient } from "@/lib/supabase/server";
import { CtaBanner, DoctorCard, DotLink, Eyebrow, SectionHead } from "@/components/site/blocks";
import { STATS, VALUES } from "@/lib/site/content";

export const metadata = { title: 'About Us' };

export default async function AboutPage() {
  const supabase = await createClient();
  const { data: doctors } = await supabase.from('legacy_doctors').select('*').limit(8);

  return (
    <div className="about-page md-page">
      <Header />
      <main className="main">
        <section className="md-pagehead is-dark">
          <div className="md-wrap">
            <Eyebrow light>About us</Eyebrow>
            <h1>Care built on trust.</h1>
          </div>
        </section>

        <section className="md-sec">
          <div className="md-wrap">
            <SectionHead eyebrow="Our story" title={<>A hospital shaped by<br />the people it serves.</>} text="A multi speciality hospital in Dhaka for outpatient, inpatient and emergency care." />
            <div className="md-story">
              <img src="/assets/img/health/facilities-9.webp" alt="Our hospital" loading="lazy" />
              <div>
                <h3>Medicine practiced with time, clarity, and respect.</h3>
                <p>We want every patient to understand their diagnosis and feel heard. Online booking, a visible queue and records you can read yourself are part of that.</p>
                <p>Specialists in medicine, surgery, women and child health, heart, brain, kidney and more are supported by laboratory, imaging, intensive care and a 24 hour emergency department.</p>
                <DotLink href="/services">Explore services</DotLink>
              </div>
            </div>
          </div>
        </section>

        <section className="md-numbers md-numbers-row">
          <div className="md-wrap md-stats-row">
            {STATS.map((s) => (
              <div key={s.label}><strong>{s.value}</strong><span>{s.label}</span></div>
            ))}
          </div>
        </section>

        <section className="md-sec md-sec-dark">
          <div className="md-wrap">
            <SectionHead light eyebrow="Our values" title="What guides every decision" text="Four commitments we ask of every doctor, nurse and staff member." />
            <div className="md-values">
              {VALUES.map((v) => (
                <div key={v.title} className="md-feature">
                  <span className="md-ico"><i className={`bi ${v.icon}`} /></span>
                  <h4>{v.title}</h4>
                  <p>{v.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="doctors" className="md-sec md-sec-mist">
          <div className="md-wrap">
            <SectionHead eyebrow="Our doctors" title="Meet the people behind your care" text="Specialists across our departments. Open a profile to see degrees and book a visit." />
            <div className="md-docs">
              {(doctors ?? []).map((d: any) => <DoctorCard key={d.id} doc={d} />)}
            </div>
            <div className="md-center"><DotLink href="/doctors" solid={false}>Meet the full team</DotLink></div>
          </div>
        </section>

        <CtaBanner title="Ready when you need us." />
      </main>
      <Footer />
    </div>
  );
}
