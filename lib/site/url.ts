const configured = process.env.NEXT_PUBLIC_APP_URL;
// URL is set by Netlify; it also covers a live site still configured with a localhost address.
export const siteUrl = ((!configured || configured.includes('localhost') ? process.env.URL : '') || configured || 'http://localhost:3000').replace(/\/+$/, '');
