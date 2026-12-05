'use server';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/requireRole';

export async function assignCompounderDoctor(formData: FormData) {
  await requireRole(['admin']);
  const id = String(formData.get('id') ?? '');
  const doctorId = String(formData.get('doctor_id') ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Invalid compounder');
  if (doctorId && !/^[0-9a-f-]{36}$/i.test(doctorId)) throw new Error('Invalid doctor');
  const supabase = await createClient();
  const { error } = await supabase.from('compounders').update({ assigned_doctor_id: doctorId || null }).eq('id', id);
  if (error) throw new Error('Could not assign the doctor');
  revalidatePath(`/admin/compounders/${id}`);
  revalidatePath('/admin/compounders');
}
