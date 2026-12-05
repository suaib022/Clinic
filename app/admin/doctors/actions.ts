'use server';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/requireRole';

// Changing the fee affects future bookings only; existing payments keep their stored amount.
export async function updateDoctorFee(formData: FormData) {
  await requireRole(['admin']);
  const id = String(formData.get('id') ?? '');
  const fee = Number(formData.get('fee'));
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Invalid doctor');
  if (!Number.isFinite(fee) || fee < 0 || fee > 100000) throw new Error('Fee must be between 0 and 100000');
  const supabase = await createClient();
  const { error } = await supabase.from('doctors').update({ consultation_fee: fee }).eq('id', id);
  if (error) throw new Error('Could not update the fee');
  revalidatePath(`/admin/doctors/${id}`);
  revalidatePath('/admin/doctors');
}

const UUID_RE = /^[0-9a-f-]{36}$/i;
const HHMM = /^\d{2}:\d{2}$/;

// Weekly schedule rows used by the availability rules (generateSlots).
export async function addDoctorSchedule(formData: FormData) {
  await requireRole(['admin']);
  const doctorId = String(formData.get('doctor_id') ?? '');
  const day = Number(formData.get('day_of_week'));
  const start = String(formData.get('start_time') ?? '');
  const end = String(formData.get('end_time') ?? '');
  const slot = Number(formData.get('slot_duration_minutes'));
  if (!UUID_RE.test(doctorId)) throw new Error('Invalid doctor');
  if (!Number.isInteger(day) || day < 0 || day > 6) throw new Error('Choose a day');
  if (!HHMM.test(start) || !HHMM.test(end) || start >= end) throw new Error('End time must be after start time');
  if (!Number.isInteger(slot) || slot < 5 || slot > 60) throw new Error('Slot length must be 5–60 minutes');
  const { supabaseAdmin } = await import('@/lib/supabase/admin');
  const { error } = await supabaseAdmin.from('doctor_schedules').insert({
    doctor_id: doctorId, day_of_week: day, start_time: `${start}:00`, end_time: `${end}:00`, slot_duration_minutes: slot, is_active: true,
  });
  if (error) throw new Error('Could not save the schedule');
  revalidatePath(`/admin/doctors/${doctorId}`);
}

export async function deleteDoctorSchedule(formData: FormData) {
  await requireRole(['admin']);
  const doctorId = String(formData.get('doctor_id') ?? '');
  const id = String(formData.get('id') ?? '');
  if (!UUID_RE.test(doctorId) || !UUID_RE.test(id)) throw new Error('Invalid schedule');
  const { supabaseAdmin } = await import('@/lib/supabase/admin');
  const { error } = await supabaseAdmin.from('doctor_schedules').delete().eq('id', id).eq('doctor_id', doctorId);
  if (error) throw new Error('Could not remove the schedule');
  revalidatePath(`/admin/doctors/${doctorId}`);
}
