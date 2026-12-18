import BrandMark from '@/components/BrandMark';
import HeaderAuthLinks from '@/components/HeaderAuthLinks'
import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'

export default async function Header() {
  const supabase = await createClient();
  const { data: specialities } = await supabase.from('specialities').select('*').order('name');

  return (
    <header id="header" className="header fixed-top">
      <style dangerouslySetInnerHTML={{
        __html: `
        .mega-dropdown {
            position: static !important;
        }
        .mega-dropdown .mega-menu {
            display: none;
            position: absolute;
            top: 100%;
            left: 50%;
            transform: translateX(-50%);
            width: 950px;
            max-width: 95vw;
            z-index: 999;
            background-color: #fff;
            padding: 30px 40px;
            border-radius: 8px;
            box-shadow: 0 15px 40px rgba(0,0,0,0.12);
            border: 1px solid #eaeaea;
        }
        .mega-dropdown:hover .mega-menu {
            display: block;
        }
        .department-link {
            transition: all 0.2s ease;
            font-size: 13px !important;
            color: #777 !important;
            padding: 12px 10px;
            border-bottom: 1px solid #f0f0f0;
            display: block;
            white-space: normal !important;
            line-height: 1.4;
            word-wrap: break-word;
        }
        .department-link:hover {
            color: #08826F !important;
        }
    `}} />

      <div className="branding">
        <div className="container position-relative cl-hdr">
          <nav id="navmenu" className="navmenu">
            <ul className="cl-hdr-list">
              <li className="d-xl-none"><a href="/" className="active">Home</a></li>
              <li><a href="/about">About</a></li>
              <li className="dropdown mega-dropdown">
                <a href="/departments"><span>Departments</span> <i className="bi bi-chevron-down toggle-dropdown"></i></a>
                <div className="mega-menu">
                  <div className="row gx-4 gy-2">
                    {specialities && specialities.map((dept: any) => (
                      <div className="col-md-3 col-6" key={dept.id} suppressHydrationWarning>
                        <Link href={`/doctors?dept=${encodeURIComponent(dept.name)}`} className="text-decoration-none text-secondary small d-block py-2 department-link">
                          {dept.name}
                        </Link>
                      </div>
                    ))}
                  </div>
                </div>
              </li>
              <li><a href="/services">Services</a></li>
              <li><a href="/doctors">Doctors</a></li>
              <li><a href="/#faq">FAQ</a></li>
              <li><a href="/contact">Contact</a></li>
              <li className="d-xl-none"><ul className="cl-hdr-mauth"><HeaderAuthLinks /></ul></li>
              <li className="cl-nav-cta d-xl-none">
                <a href="/appointment" className="cl-hdr-cta"><span>Book appointment</span><i aria-hidden="true" /></a>
              </li>
            </ul>
            <i className="mobile-nav-toggle d-xl-none bi bi-list"></i>
          </nav>

          <a href="/" className="logo cl-hdr-logo d-flex align-items-center">
            <BrandMark as="h1" light />
          </a>

          <div className="cl-hdr-right d-none d-xl-flex">
            <ul className="cl-hdr-auth"><HeaderAuthLinks /></ul>
            <a href="/appointment" className="cl-hdr-cta"><span>Book appointment</span><i aria-hidden="true" /></a>
          </div>
        </div>
      </div>

    </header>
  );
}
