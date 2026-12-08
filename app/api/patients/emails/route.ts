import { z } from 'zod';
import { getApiUser } from '@/lib/queue/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { pickEmail } from '@/lib/patientEmail';
import { json } from '../../queue/_http';

const Body = z.object({ uhids: z.array(z.string().min(1).max(40)).min(1).max(100) });
type Patient = { uhid: string; email: string | null; auth_user_id: string | null };

/** Contact email for staff. POST so patient identifiers stay out of URLs and logs. */
export async function POST(req: Request) {
  const u = await getApiUser();
  if (!u) return json({ error: 'Login required' }, 401);
  if (!['doctor', 'compounder', 'admin'].includes(u.role)) return json({ error: 'Not allowed' }, 403);
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return json({ error: 'Invalid request' }, 400);

  // Only patients whose records this login can already read (a doctor: their own patients).
  const { data: seen } = await u.supabase.from('patients').select('uhid, email, auth_user_id').in('uhid', body.data.uhids);
  const patients = (seen ?? []) as Patient[];
  const accounts = [...new Set(patients.map((p) => p.auth_user_id).filter(Boolean))] as string[];
  const [{ data: logins }, { data: relatives }] = await Promise.all([
    supabaseAdmin.from('users').select('id, email').in('id', accounts),
    supabaseAdmin.from('patients').select('email, auth_user_id').in('auth_user_id', accounts).order('created_at'),
  ]);

  return json(Object.fromEntries(patients.map((p) => [p.uhid, pickEmail(
    p.email,
    logins?.find((l) => l.id === p.auth_user_id)?.email,
    (relatives ?? []).filter((r) => p.auth_user_id && r.auth_user_id === p.auth_user_id).map((r) => r.email),
  )])));
}
