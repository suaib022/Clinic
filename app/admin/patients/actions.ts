'use server';
import { dobError } from '@/lib/timeRules';
import { todayDhaka } from '@/lib/format';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { requireRole } from '@/lib/auth/requireRole';
import { supabaseAdmin } from '@/lib/supabase/admin';

const UUID = /^[0-9a-f-]{36}$/i;
const MOBILE = /^\+8801[3-9]\d{8}$/; // same format the public booking form accepts
const GENDERS = ['male', 'female', 'other'];

function readPatient(formData: FormData) {
  const v = (k: string) => String(formData.get(k) ?? '').trim();
  return {
    full_name: v('full_name').replace(/\s+/g, ' '),
    father_name: v('father_name') || null,
    gender: v('gender'),
    dob: v('dob'),
    mobile_no: v('mobile_no').replace(/\s/g, ''),
    address: v('address') || null,
    city: v('city') || null,
    state: v('state') || null,
    country: v('country') || null,
  };
}

function check(p: ReturnType<typeof readPatient>): string | null {
  if (p.full_name.length < 2 || p.full_name.length > 100) return 'Full name must be 2–100 characters';
  if (!GENDERS.includes(p.gender)) return 'Choose a gender';
  const badDob = dobError(p.dob, todayDhaka());
  if (badDob) return badDob;
  if (!MOBILE.test(p.mobile_no)) return 'Mobile number must look like +8801712345678';
  return null;
}

export async function registerPatient(formData: FormData) {
  await requireRole(['admin']);
  const p = readPatient(formData);
  const problem = check(p);
  if (problem) redirect(`/admin/patients/new?error=${encodeURIComponent(problem)}`);

  const uhid = `UHID${Math.floor(10000000 + Math.random() * 90000000)}`;
  const pin = Math.floor(100000 + Math.random() * 900000).toString();
  const email = `${uhid.toLowerCase()}@patients.clinic.local`;
  const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
    email, password: pin, email_confirm: true, user_metadata: { full_name: p.full_name },
  });
  if (authError || !authUser.user) redirect(`/admin/patients/new?error=${encodeURIComponent('Could not create the sign-in account')}`);

  const { data: row, error } = await supabaseAdmin.from('patients')
    .insert({ ...p, uhid, email, auth_user_id: authUser.user.id }).select('id').single();
  if (error || !row) {
    await supabaseAdmin.auth.admin.deleteUser(authUser.user.id);
    redirect(`/admin/patients/new?error=${encodeURIComponent('Could not save the patient')}`);
  }

  // The PIN is shown once on the next page. A short-lived, httpOnly cookie keeps it out of URLs and history.
  (await cookies()).set('flash_patient_pin', `${uhid}|${pin}`, { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', maxAge: 120, path: '/admin/patients' });
  revalidatePath('/admin/patients');
  redirect(`/admin/patients/${row.id}?created=1`);
}

export async function updatePatient(formData: FormData) {
  await requireRole(['admin']);
  const id = String(formData.get('id') ?? '');
  if (!UUID.test(id)) throw new Error('Invalid patient');
  const p = readPatient(formData);
  const problem = check(p);
  if (problem) redirect(`/admin/patients/${id}/edit?error=${encodeURIComponent(problem)}`);
  const { error } = await supabaseAdmin.from('patients').update(p).eq('id', id);
  if (error) redirect(`/admin/patients/${id}/edit?error=${encodeURIComponent('Could not save changes')}`);
  revalidatePath(`/admin/patients/${id}`);
  revalidatePath('/admin/patients');
  redirect(`/admin/patients/${id}?updated=1`);
}
