import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // No floating dev badge over the sidebar while developing or recording demos.
  devIndicators: false,
  outputFileTracingIncludes: {
    '/admin/pharmacy': ['./server-data/medicines.json'],
    '/doctor/prescriptions': ['./server-data/medicines.json'],
  },
  // PDF rendering uses native canvas bindings; keep them out of the server bundle.
  serverExternalPackages: ["pdf-to-img", "pdfjs-dist", "@napi-rs/canvas"],
  // Removed per-role login pages; bookmarks and browser history still point at them.
  async redirects() {
    return [
      ...["/admin/login", "/doctor/login", "/patient/login"].map((source) => ({ source, destination: "/login", permanent: false })),
      { source: "/patient/records/access-log", destination: "/patient/access-log", permanent: false },
    ];
  },
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
