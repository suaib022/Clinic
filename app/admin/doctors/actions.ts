'use server';
import { revalidatePath } from 'next/cache';
import { requireRole } from '@/lib/auth/requireRole';
import { fail } from '@/lib/admin/fail';
import { scheduleError } from '@/lib/timeRules';

// Changing the fee affects future bookings only; existing payments keep their stored amount.
export async function updateDoctorFee(formData: FormData) {
  await requireRole(['admin']);
  const id = String(formData.get('id') ?? '');
  const fee = Number(formData.get('fee'));
  if (!/^[0-9a-f-]{36}$/i.test(id)) fail(`/admin/doctors/${formData.get('id')}`, 'Invalid doctor');
  if (!Number.isFinite(fee) || fee < 0 || fee > 100000) fail(`/admin/doctors/${formData.get('id')}`, 'Fee must be between 0 and 100000');
  // RLS silently ignores an admin's update on doctors (0 rows, no error), so use the service role after the check above.
  const { supabaseAdmin } = await import('@/lib/supabase/admin');
  const { data, error } = await supabaseAdmin.from('doctors').update({ consultation_fee: fee }).eq('id', id).select('id');
  if (error || !data?.length) fail(`/admin/doctors/${formData.get('id')}`, 'Could not update the fee');
  revalidatePath(`/admin/doctors/${id}`);
  revalidatePath('/admin/doctors');
}

const UUID_RE = /^[0-9a-f-]{36}$/i;

// Weekly schedule rows used by the availability rules (generateSlots).
export async function addDoctorSchedule(formData: FormData) {
  await requireRole(['admin']);
  const doctorId = String(formData.get('doctor_id') ?? '');
  const day = Number(formData.get('day_of_week'));
  const start = String(formData.get('start_time') ?? '');
  const end = String(formData.get('end_time') ?? '');
  const slot = Number(formData.get('slot_duration_minutes'));
  if (!UUID_RE.test(doctorId)) fail(`/admin/doctors/${formData.get('doctor_id')}`, 'Invalid doctor');
  if (!Number.isInteger(day) || day < 0 || day > 6) fail(`/admin/doctors/${formData.get('doctor_id')}`, 'Choose a day');
  const problem = scheduleError(start, end, slot);
  if (problem) fail(`/admin/doctors/${doctorId}`, problem);
  const { supabaseAdmin } = await import('@/lib/supabase/admin');
  const { error } = await supabaseAdmin.from('doctor_schedules').insert({
    doctor_id: doctorId, day_of_week: day, start_time: `${start}:00`, end_time: `${end}:00`, slot_duration_minutes: slot, is_active: true,
  });
  if (error) fail(`/admin/doctors/${formData.get('doctor_id')}`, error.code === '23505' ? 'That day is already in the schedule. Remove it first.' : 'Could not save the schedule');
  revalidatePath(`/admin/doctors/${doctorId}`);
}

export async function deleteDoctorSchedule(formData: FormData) {
  await requireRole(['admin']);
  const doctorId = String(formData.get('doctor_id') ?? '');
  const id = String(formData.get('id') ?? '');
  if (!UUID_RE.test(doctorId) || !UUID_RE.test(id)) fail(`/admin/doctors/${formData.get('doctor_id')}`, 'Invalid schedule');
  const { supabaseAdmin } = await import('@/lib/supabase/admin');
  const { error } = await supabaseAdmin.from('doctor_schedules').delete().eq('id', id).eq('doctor_id', doctorId);
  if (error) fail(`/admin/doctors/${formData.get('doctor_id')}`, 'Could not remove the schedule');
  revalidatePath(`/admin/doctors/${doctorId}`);
}
