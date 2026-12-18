import type { Metadata } from "next";
import Script from "next/script";
import ActionOverlay from "@/components/ActionOverlay";
import ScriptLoader from "@/components/ScriptLoader";
import MotionInit from "@/components/site/MotionInit";
import { AuthProvider } from "@/components/AuthProvider";
import DashboardFrame from "@/components/DashboardFrame";
import "./globals.css";

export const metadata: Metadata = {
  title: "Oushodh Clinic | Hospital Management System",
  description: "Book doctor appointments online, follow the queue and keep your prescriptions and lab reports in one place.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link href="/assets/img/favicon.png" rel="icon" />
        <link href="/assets/img/apple-touch-icon.png" rel="apple-touch-icon" />

        <link href="https://fonts.googleapis.com" rel="preconnect" />
        <link href="https://fonts.gstatic.com" rel="preconnect" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Hind+Siliguri:wght@400;500;600;700&family=Lilex:wght@400;500&display=swap"
          rel="stylesheet"
        />

        <link href="/assets/vendor/bootstrap/css/bootstrap.min.css" rel="stylesheet" />
        <link href="/assets/vendor/bootstrap-icons/bootstrap-icons.css" rel="stylesheet" />
        <link href="/assets/vendor/aos/aos.css" rel="stylesheet" />
        <link href="/assets/vendor/glightbox/css/glightbox.min.css" rel="stylesheet" />
        <link href="/assets/vendor/fontawesome-free/css/all.min.css" rel="stylesheet" />
        <link href="/assets/vendor/swiper/swiper-bundle.min.css" rel="stylesheet" />
        <link href="/assets/css/main.css" rel="stylesheet" />
        <link href="/assets/css/clireo.css" rel="stylesheet" />
        <link href="/assets/css/medora.css" rel="stylesheet" />
        <link href="/assets/css/oushodh.css" rel="stylesheet" />
      </head>
      <body className="index-page" suppressHydrationWarning>
        <AuthProvider>
          <DashboardFrame>{children}</DashboardFrame>
        </AuthProvider>

        {/* Scroll Top */}
        <a href="#!" id="scroll-top" className="scroll-top d-flex align-items-center justify-content-center"><i className="bi bi-arrow-up-short"></i></a>

        {process.env.NODE_ENV === 'production' && (
          <Script id="clinic-worker" strategy="afterInteractive">
            {"if('serviceWorker' in navigator) navigator.serviceWorker.register('/clinic-worker.js').catch(()=>{});"}
          </Script>
        )}
        <ActionOverlay />
        <ScriptLoader />
        <MotionInit />
      </body>
    </html>
  );
}


