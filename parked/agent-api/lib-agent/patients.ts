// Patient lookup and identity check for the agent. Stored values are never returned to the caller.
import { supabaseAdmin } from '@/lib/supabase/admin';
import { checkRateLimit, logAttempt } from '@/lib/auth/rateLimit';
import { normalizeEmail, normalizePhone, normalizeUhid, toStoredPhone } from './validate';

type Row = { id: string; uhid: string; full_name: string; email: string | null; mobile_no: string | null; dob: string | null };
const COLS = 'id, uhid, full_name, email, mobile_no, dob';

/** Finds patients by any of email / phone / UHID. Family members can share nothing, so each hit is one person. */
export async function findPatients(q: { email?: unknown; phone?: unknown; uhid?: unknown }): Promise<Row[]> {
  const found = new Map<string, Row>();
  const email = normalizeEmail(q.email), phone = normalizePhone(q.phone), uhid = normalizeUhid(q.uhid);
  const queries = [
    email && supabaseAdmin.from('patients').select(COLS).ilike('email', email),
    phone && supabaseAdmin.from('patients').select(COLS).in('mobile_no', [toStoredPhone(phone), phone]),
    uhid && supabaseAdmin.from('patients').select(COLS).eq('uhid', uhid),
  ].filter(Boolean) as PromiseLike<{ data: Row[] | null }>[];
  for (const r of await Promise.all(queries)) for (const p of r.data ?? []) found.set(p.id, p);
  return [...found.values()];
}

const norm = (s: unknown) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const digits = (s: unknown) => String(s ?? '').replace(/\D/g, '').slice(-10);

export type Answers = { name?: unknown; email?: unknown; phone?: unknown; uhid?: unknown; dob?: unknown };

/** How many of the supplied answers match the record. */
export function countMatches(p: Row, a: Answers): { given: number; matched: number } {
  const checks: [boolean, boolean][] = [];
  if (a.name) checks.push([true, norm(a.name) === norm(p.full_name)]);
  if (a.email) checks.push([true, norm(a.email) === norm(p.email)]);
  if (a.phone) checks.push([true, !!p.mobile_no && digits(a.phone) === digits(p.mobile_no)]);
  if (a.uhid) checks.push([true, norm(a.uhid) === norm(p.uhid)]);
  if (a.dob) checks.push([true, String(a.dob).trim() === p.dob]);
  return { given: checks.length, matched: checks.filter(([, ok]) => ok).length };
}

/** Needs at least two answers, all correct, and not more than 5 failures per 15 minutes. */
export async function verifyPatient(p: Row, a: Answers): Promise<{ ok: boolean; reason?: 'locked' | 'need_more' | 'mismatch' }> {
  const id = `agent:${p.id}`;
  if (!(await checkRateLimit(id, 'agent'))) return { ok: false, reason: 'locked' };
  const { given, matched } = countMatches(p, a);
  if (given < 2) return { ok: false, reason: 'need_more' };
  if (matched === given) return { ok: true };
  await logAttempt(id, 'agent');
  return { ok: false, reason: 'mismatch' };
}
