import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { CtaBanner, Eyebrow, FaqSection, SectionHead, ServiceGrid, StepsSection } from "@/components/site/blocks";

export const metadata = { title: 'Specialist Services and Departments' };

export default function ServicesPage() {
  return (
    <div className="services-page md-page">
      <Header />
      <main className="main">
        <section className="md-pagehead">
          <div className="md-wrap">
            <Eyebrow>Services</Eyebrow>
            <h1>Specialist care for every need.</h1>
          </div>
        </section>

        <section className="md-sec">
          <div className="md-wrap">
            <SectionHead eyebrow="Departments" title="Find the right care" text="Choose a department to see what we treat, what to expect, and when we are open." />
            <ServiceGrid light />
          </div>
        </section>

        <StepsSection light />
        <FaqSection title="Questions before your visit" text="Clear answers about appointments, payment and what to bring." />
        <CtaBanner title="Not sure which department you need?" text="A general medicine doctor is a good first visit and can refer you to the right specialist." />
      </main>
      <Footer />
    </div>
  );
}
