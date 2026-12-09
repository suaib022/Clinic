// Admin booking and rescheduling. Reuses the same availability rules (generateSlots) and the same
// create_appointment database function as the patient booking API, so business rules stay in one place.
import { after } from 'next/server';
import { addMinutes, format, parse } from 'date-fns';
import { notifyAppointment } from '@/lib/mail/notify';
import { toZonedTime } from 'date-fns-tz';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { generateSlots } from '@/lib/slots';

export const MAX_PER_PATIENT_PER_DAY = 3; // same limit as the patient booking API
export const UUID = /^[0-9a-f-]{36}$/i;
export const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const TIME = /^\d{2}:\d{2}(:\d{2})?$/;

export type BookingResult = { ok: true; reference: string; appointmentId?: string } | { ok: false; error: string };

const todayDhaka = () => format(toZonedTime(new Date(), 'Asia/Dhaka'), 'yyyy-MM-dd');

export function validateRequest(input: { patientId?: string; doctorId: string; date: string; startTime: string }): string | null {
  if (input.patientId !== undefined && !UUID.test(input.patientId)) return 'Choose a valid patient';
  if (!UUID.test(input.doctorId)) return 'Choose a valid doctor';
  if (!DATE.test(input.date)) return 'Choose a valid date';
  if (input.date < todayDhaka()) return 'The date must be today or later';
  if (!TIME.test(input.startTime)) return 'Choose a valid time';
  return null;
}

export async function bookSlot(patientId: string, doctorId: string, date: string, startTimeRaw: string, exemptAppointmentId?: string): Promise<BookingResult> {
  const startTime = startTimeRaw.length === 5 ? `${startTimeRaw}:00` : startTimeRaw;

  // Daily limit per patient (ignores the appointment being moved, which is cancelled first).
  const { data: today } = await supabaseAdmin.from('appointments').select('id').eq('patient_id', patientId).gte('created_at', `${todayDhaka()}T00:00:00+06:00`);
  if ((today ?? []).filter((a) => a.id !== exemptAppointmentId).length >= MAX_PER_PATIENT_PER_DAY) {
    return { ok: false, error: 'This patient has reached the maximum number of appointments for today' };
  }

  const { slots, slotDuration } = await generateSlots(supabaseAdmin, doctorId, date);
  const slot = slots.find((s) => s.start_time === startTime);
  if (!slot) return { ok: false, error: 'That time is not part of this doctor’s schedule' };
  if (!slot.available) return { ok: false, error: 'That slot is taken, on a break, or already past' };

  const end_time = format(addMinutes(parse(startTime, 'HH:mm:ss', new Date()), slotDuration), 'HH:mm:ss');
  const { data, error } = await supabaseAdmin.rpc('create_appointment', {
    p_patient_id: patientId,
    p_doctor_id: doctorId,
    p_appointment_date: date,
    p_start_time: startTime,
    p_end_time: end_time,
    p_serial_no: slot.serial_no,
    p_scheduled_start: `${date}T${startTime}+06:00`,
    p_slot_minutes: slotDuration,
    p_visit_type: 'new',
  });
  if (error) {
    if (error.code === '23505') return { ok: false, error: 'This patient already has an appointment with this doctor on that date' };
    if (error.message.includes('already booked')) return { ok: false, error: 'Slot just taken, pick another' };
    return { ok: false, error: 'Could not save the appointment' };
  }
  const reference = (data as any)?.reference ?? (data as any)?.appointment_id ?? (data as any)?.id ?? 'saved';
  return { ok: true, reference: String(reference), appointmentId: (data as any)?.id };
}

export async function adminBook(input: { patientId: string; doctorId: string; date: string; startTime: string }): Promise<BookingResult> {
  const bad = validateRequest(input);
  if (bad) return { ok: false, error: bad };
  const r = await bookSlot(input.patientId, input.doctorId, input.date, input.startTime);
  if (r.ok && r.appointmentId) { const id = r.appointmentId; after(() => notifyAppointment('booked', id)); }
  return r;
}

export async function adminReschedule(input: { appointmentId: string; doctorId: string; date: string; startTime: string }): Promise<BookingResult> {
  const bad = validateRequest({ doctorId: input.doctorId, date: input.date, startTime: input.startTime });
  if (bad) return { ok: false, error: bad };
  if (!UUID.test(input.appointmentId)) return { ok: false, error: 'Invalid appointment' };

  const { data: old } = await supabaseAdmin
    .from('appointments')
    .select('id, patient_id, doctor_id, appointment_date, start_time, end_time, serial_no, slot_minutes, status')
    .eq('id', input.appointmentId).maybeSingle();
  if (!old) return { ok: false, error: 'Appointment not found' };
  if (['completed', 'cancelled', 'no_show', 'no-show'].includes(String(old.status))) {
    return { ok: false, error: 'Only upcoming appointments can be rescheduled' };
  }
  if (old.appointment_date === input.date && old.doctor_id === input.doctorId && String(old.start_time).slice(0, 8) === (input.startTime.length === 5 ? `${input.startTime}:00` : input.startTime)) {
    return { ok: false, error: 'Choose a different time' };
  }

  // Check the new slot before cancelling anything.
  const check = await generateSlots(supabaseAdmin, input.doctorId, input.date);
  const target = check.slots.find((s) => s.start_time === (input.startTime.length === 5 ? `${input.startTime}:00` : input.startTime));
  if (!target || !target.available) return { ok: false, error: 'That slot is not available' };

  // 1) cancel the original through the same database function the app uses.
  const supabase = await createClient();
  const { error: cancelErr } = await supabase.rpc('cancel_appointment', { p_id: input.appointmentId, p_reason: 'Rescheduled by admin' });
  if (cancelErr) return { ok: false, error: `Could not move the appointment: ${cancelErr.message}` };

  // 2) book the new slot.
  const oldWhen = `${old.appointment_date} ${String(old.start_time).slice(0, 5)}`;
  const booked = await bookSlot(old.patient_id, input.doctorId, input.date, input.startTime, input.appointmentId);
  if (booked.ok) {
    if (booked.appointmentId) { const id = booked.appointmentId; after(() => notifyAppointment('rescheduled', id, { oldWhen })); }
    return booked;
  }

  // 3) restore the original booking so nothing is lost.
  const restore = await supabaseAdmin.rpc('create_appointment', {
    p_patient_id: old.patient_id,
    p_doctor_id: old.doctor_id,
    p_appointment_date: old.appointment_date,
    p_start_time: old.start_time,
    p_end_time: old.end_time,
    p_serial_no: old.serial_no,
    p_scheduled_start: `${old.appointment_date}T${String(old.start_time).slice(0, 8)}+06:00`,
    p_slot_minutes: old.slot_minutes,
    p_visit_type: 'new',
  });
  return restore.error
    ? { ok: false, error: `${booked.error} The original appointment was cancelled and could not be restored. Please rebook the patient.` }
    : { ok: false, error: `${booked.error} The original appointment was kept.` };
}
