'use server';
import { revalidatePath } from 'next/cache';
import { requireRole } from '@/lib/auth/requireRole';
import { fail } from '@/lib/admin/fail';
import { supabaseAdmin } from '@/lib/supabase/admin';

export async function assignCompounderDoctor(formData: FormData) {
  await requireRole(['admin']);
  const id = String(formData.get('id') ?? '');
  const doctorId = String(formData.get('doctor_id') ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) fail(`/admin/compounders/${formData.get('id')}`, 'Invalid compounder');
  if (doctorId && !/^[0-9a-f-]{36}$/i.test(doctorId)) fail(`/admin/compounders/${formData.get('id')}`, 'Invalid doctor');
  // RLS silently ignores this update for admins (0 rows, no error): use the service role after requireRole.
  const { data, error } = await supabaseAdmin.from('compounders').update({ assigned_doctor_id: doctorId || null }).eq('id', id).select('id');
  if (error || !data?.length) fail(`/admin/compounders/${formData.get('id')}`, 'Could not assign the doctor');
  revalidatePath(`/admin/compounders/${id}`);
  revalidatePath('/admin/compounders');
}
