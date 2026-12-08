// URL is set by Netlify at build time; it covers a missing NEXT_PUBLIC_APP_URL.
export const siteUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.URL || 'http://localhost:3000').replace(/\/+$/, '');
