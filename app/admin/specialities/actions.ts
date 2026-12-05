'use server';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireRole } from '@/lib/auth/requireRole';

const UUID = /^[0-9a-f-]{36}$/i;

export async function createSpeciality(formData: FormData) {
  await requireRole(['admin']);
  const name = String(formData.get('name') ?? '').trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 80) throw new Error('Department name must be 2–80 characters');
  const supabase = await createClient();
  const { error } = await supabase.from('specialities').insert({ name });
  if (error) throw new Error(error.code === '23505' ? 'That department already exists' : 'Could not create the department');
  revalidatePath('/admin/specialities');
}

export async function renameSpeciality(formData: FormData) {
  await requireRole(['admin']);
  const id = String(formData.get('id') ?? '');
  const name = String(formData.get('name') ?? '').trim().replace(/\s+/g, ' ');
  if (!UUID.test(id)) throw new Error('Invalid department');
  if (name.length < 2 || name.length > 80) throw new Error('Department name must be 2–80 characters');
  const supabase = await createClient();
  const { error } = await supabase.from('specialities').update({ name }).eq('id', id);
  if (error) throw new Error(error.code === '23505' ? 'That department already exists' : 'Could not rename the department');
  revalidatePath('/admin/specialities');
  revalidatePath(`/admin/specialities/${id}`);
}

export async function deleteSpeciality(formData: FormData) {
  await requireRole(['admin']);
  const id = String(formData.get('id') ?? '');
  if (!UUID.test(id)) throw new Error('Invalid department');
  // Refuse to delete a department that still has doctors, so no doctor loses a link silently.
  const { count } = await supabaseAdmin.from('doctor_specialities').select('*', { count: 'exact', head: true }).eq('speciality_id', id);
  if ((count ?? 0) > 0) throw new Error('Remove all doctors from this department before deleting it');
  const supabase = await createClient();
  const { error } = await supabase.from('specialities').delete().eq('id', id);
  if (error) throw new Error('Could not delete the department');
  revalidatePath('/admin/specialities');
}

export async function assignDoctorToSpeciality(formData: FormData) {
  await requireRole(['admin']);
  const specialityId = String(formData.get('speciality_id') ?? '');
  const doctorId = String(formData.get('doctor_id') ?? '');
  if (!UUID.test(specialityId) || !UUID.test(doctorId)) throw new Error('Invalid selection');
  const { error } = await supabaseAdmin.from('doctor_specialities').upsert({ doctor_id: doctorId, speciality_id: specialityId }, { onConflict: 'doctor_id,speciality_id', ignoreDuplicates: true });
  if (error) throw new Error('Could not assign the doctor');
  revalidatePath(`/admin/specialities/${specialityId}`);
  revalidatePath('/admin/specialities');
}

export async function removeDoctorFromSpeciality(formData: FormData) {
  await requireRole(['admin']);
  const specialityId = String(formData.get('speciality_id') ?? '');
  const doctorId = String(formData.get('doctor_id') ?? '');
  if (!UUID.test(specialityId) || !UUID.test(doctorId)) throw new Error('Invalid selection');
  const { error } = await supabaseAdmin.from('doctor_specialities').delete().eq('speciality_id', specialityId).eq('doctor_id', doctorId);
  if (error) throw new Error('Could not remove the doctor');
  revalidatePath(`/admin/specialities/${specialityId}`);
  revalidatePath('/admin/specialities');
}
