import type { MetadataRoute } from 'next';
import { createClient } from '@supabase/supabase-js';
import { SERVICES } from '@/lib/site/content';
import { siteUrl } from '@/lib/site/url';

export const revalidate = 3600; // new doctors appear within an hour

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Anon key, no cookies: lists only what a visitor can already see.
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)!);
  const { data: doctors, error } = await supabase.from('legacy_doctors').select('id').order('id');
  if (error) console.error('sitemap: could not list doctors', error.message);

  return [
    '', '/about', '/services', '/departments', '/doctors', '/appointment', '/contact',
    ...SERVICES.map((s) => `/services/${s.slug}`),
    ...(doctors ?? []).map((d) => `/doctors/${d.id}`),
  ].map((path) => ({ url: `${siteUrl}${path}` }));
}
