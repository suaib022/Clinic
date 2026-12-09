// Logic behind /api/agent/*. Every function returns plain JSON; ok:false carries a message the agent can say to re-ask.
// Stored patient data and the PIN are never returned.
import { supabaseAdmin } from '@/lib/supabase/admin';
import { generateSlots } from '@/lib/slots';
import { bookSlot, validateRequest } from '@/lib/admin/booking';
import { notifyAppointment, notifyWelcomeOnly } from '@/lib/mail/notify';
import { todayDhaka } from '@/lib/format';
import { readToken, signToken } from './auth';
import { createPatientAccount } from './register';
import { findPatients, verifyPatient, type Answers } from './patients';
import { cleanName, normalizeEmail, normalizePhone, normalizeUhid, toStoredPhone, validDob } from './validate';

type In = Record<string, any>;
type Out = Record<string, unknown> & { ok: boolean };
const fail = (message: string, extra: Record<string, unknown> = {}): Out => ({ ok: false, message, ...extra });

const MSG = {
  email: 'That email does not look valid. Please ask the patient to say or type it again.',
  phone: 'The mobile number must be 11 digits and start with 01, for example 01712345678. Please ask again.',
  uhid: 'A UHID is the letters UHID followed by 8 digits. Please ask again.',
  name: 'Please ask for the full name again (letters only).',
  dob: 'Please ask for a valid date of birth in the past, as day, month and year.',
};

const verifiedPatient = (b: In) => {
  const id = readToken(b.verified_token, 'verified');
  return id && id === b.patient_id ? id : null;
};
const NOT_VERIFIED = fail('The patient is not verified. Verify identity first.', { reason: 'not_verified' });

export async function find(b: In): Promise<Out> {
  const given = (['email', 'phone', 'uhid'] as const).filter((k) => b[k] !== undefined && String(b[k]).trim() !== '');
  if (!given.length) return fail('Ask for an email, mobile number or UHID.');
  if (given.includes('email') && !normalizeEmail(b.email)) return fail(MSG.email, { field: 'email' });
  if (given.includes('phone') && !normalizePhone(b.phone)) return fail(MSG.phone, { field: 'phone' });
  if (given.includes('uhid') && !normalizeUhid(b.uhid)) return fail(MSG.uhid, { field: 'uhid' });
  const hits = await findPatients(b);
  return { ok: true, exists: hits.length > 0, count: hits.length, patient_id: hits.length === 1 ? hits[0].id : undefined, looked_up_by: given[0] };
}

export async function verify(b: In): Promise<Out> {
  const { data: p } = await supabaseAdmin.from('patients').select('id, uhid, full_name, email, mobile_no, dob').eq('id', b.patient_id).maybeSingle();
  if (!p) return fail('No such patient.');
  // The detail used to find the patient proves nothing, so it is ignored.
  const a: Answers = { name: b.name, email: b.email, phone: b.phone, uhid: b.uhid, dob: b.dob };
  if (b.looked_up_by in a) delete a[b.looked_up_by as keyof Answers];
  if (a.email && !normalizeEmail(a.email)) return fail(MSG.email, { field: 'email' });
  if (a.phone && !normalizePhone(a.phone)) return fail(MSG.phone, { field: 'phone' });
  const r = await verifyPatient(p, a);
  if (r.ok) return { ok: true, verified: true, patient_name: p.full_name, verified_token: signToken('verified', p.id, 30 * 60 * 1000) };
  if (r.reason === 'locked') return fail('Too many wrong answers. Ask the patient to contact the clinic desk.', { reason: 'locked' });
  if (r.reason === 'need_more') return fail('Ask for at least two details the patient has not given yet: name, email, phone, UHID or date of birth.', { reason: 'need_more' });
  return fail('The details do not match our records. You may ask again; do not say which one was wrong.', { reason: 'mismatch' });
}

const label = (d: string, t: string) => ({ date: d, time: String(t).slice(0, 5) });

export async function list(b: In): Promise<Out> {
  const pid = verifiedPatient(b);
  if (!pid) return NOT_VERIFIED;
  const { data } = await supabaseAdmin
    .from('appointments')
    .select('id, doctor_id, appointment_date, start_time, serial_no, status, payment_status')
    .eq('patient_id', pid).gte('appointment_date', todayDhaka()).in('status', ['scheduled', 'hold'])
    .order('appointment_date').order('start_time');
  const ids = [...new Set((data ?? []).map((a) => a.doctor_id))];
  const { data: docs } = ids.length ? await supabaseAdmin.from('users').select('id, full_name').in('id', ids) : { data: [] };
  const name = new Map((docs ?? []).map((d) => [d.id, d.full_name]));
  return {
    ok: true,
    count: data?.length ?? 0,
    appointments: (data ?? []).map((a) => ({
      appointment_id: a.id, ref: a.id.slice(0, 8).toUpperCase(), doctor: name.get(a.doctor_id), doctor_id: a.doctor_id,
      ...label(a.appointment_date, a.start_time), serial_no: a.serial_no, paid: a.payment_status === 'paid',
    })),
  };
}

type NewP = { full_name: string; mobile_no: string; email: string; dob: string; gender: string; father_name?: string };

function checkNewPatient(n: In): { error: Out } | { value: NewP } {
  const full_name = cleanName(n?.full_name), phone = normalizePhone(n?.phone), email = normalizeEmail(n?.email), dob = validDob(n?.dob, todayDhaka());
  if (!full_name) return { error: fail(MSG.name, { field: 'full_name' }) };
  if (!phone) return { error: fail(MSG.phone, { field: 'phone' }) };
  if (!email) return { error: fail(MSG.email, { field: 'email' }) };
  if (!dob) return { error: fail(MSG.dob, { field: 'dob' }) };
  const g = String(n?.gender ?? '').toLowerCase();
  if (!['male', 'female', 'other'].includes(g)) return { error: fail('Please ask for gender: male, female or other.', { field: 'gender' }) };
  return { value: { full_name, mobile_no: toStoredPhone(phone), email, dob, gender: g[0].toUpperCase() + g.slice(1), father_name: n.father_name ? String(n.father_name).slice(0, 80) : undefined } };
}

export async function book(b: In): Promise<Out> {
  const bad = validateRequest({ doctorId: String(b.doctor_id), date: String(b.date), startTime: String(b.start_time) });
  if (bad) return fail(bad);
  const time = String(b.start_time).length === 5 ? `${b.start_time}:00` : String(b.start_time);

  let patientId: string | null = null, pin: string | undefined, uhid: string | undefined, email: string | undefined;
  if (b.new_patient) {
    const c = checkNewPatient(b.new_patient);
    if ('error' in c) return c.error;
    const dup = await findPatients({ email: c.value.email, phone: c.value.mobile_no });
    if (dup.length) return fail('A patient with this email or phone already exists. Tell the patient and verify them instead of registering again.', { reason: 'exists', patient_id: dup.length === 1 ? dup[0].id : undefined });
    // Check the slot first so we do not create an account for a time that is already gone.
    const { slots } = await generateSlots(supabaseAdmin, b.doctor_id, b.date);
    if (!slots.find((s) => s.start_time === time)?.available) return fail('That slot is not available. Offer another time.', { reason: 'slot_taken' });
    const made = await createPatientAccount(c.value);
    if ('error' in made) return fail('Could not register the patient right now. Ask them to try again or contact the desk.');
    ({ patientId, pin, uhid, email } = { patientId: made.patientId, pin: made.pin, uhid: made.uhid, email: c.value.email });
  } else {
    patientId = verifiedPatient(b);
    if (!patientId) return NOT_VERIFIED;
  }

  const r = await bookSlot(patientId, b.doctor_id, b.date, time);
  if (!r.ok || !r.appointmentId) {
    if (pin) await notifyWelcomeOnly(patientId, pin); // the account exists, so the patient still gets the login details
    return fail(r.ok ? 'Could not save the appointment.' : r.error, { reason: 'booking_failed', registered: !!pin, uhid });
  }
  const mailed = await notifyAppointment(pin ? 'welcome' : 'booked', r.appointmentId, { pin });
  const [{ data: a }, { data: d }] = await Promise.all([
    supabaseAdmin.from('appointments').select('serial_no, payment_status').eq('id', r.appointmentId).single(),
    supabaseAdmin.from('doctors').select('consultation_fee').eq('id', b.doctor_id).single(),
  ]);
  return {
    ok: true, appointment_id: r.appointmentId, ref: r.appointmentId.slice(0, 8).toUpperCase(), serial_no: a?.serial_no,
    date: b.date, time: time.slice(0, 5), fee: d?.consultation_fee, uhid, email,
    email_sent: mailed, payment_link_emailed: mailed && a?.payment_status !== 'paid', new_patient: !!pin,
  };
}

const CANCEL_MSG: Record<string, string> = {
  not_found: 'That appointment was not found for this patient.',
  not_cancellable: 'Only upcoming scheduled appointments can be changed.',
  too_late: 'Changes are only possible up to 60 minutes before the appointment. Ask the patient to call the desk.',
};

export async function cancel(b: In): Promise<Out> {
  const pid = verifiedPatient(b);
  if (!pid) return NOT_VERIFIED;
  const { data, error } = await supabaseAdmin.rpc('agent_cancel_appointment', { p_appointment_id: b.appointment_id, p_patient_id: pid, p_reason: 'Cancelled by patient via Aura' });
  if (error) return fail('Could not cancel right now.');
  if (!data?.ok) return fail(CANCEL_MSG[data?.reason] ?? 'Could not cancel.', { reason: data?.reason });
  const mailed = await notifyAppointment('cancelled', b.appointment_id);
  return { ok: true, cancelled: true, ref: String(b.appointment_id).slice(0, 8).toUpperCase(), email_sent: mailed };
}

export async function reschedule(b: In): Promise<Out> {
  const pid = verifiedPatient(b);
  if (!pid) return NOT_VERIFIED;
  const { data: old } = await supabaseAdmin
    .from('appointments').select('id, doctor_id, appointment_date, start_time, payment_status, paid_amount, payment_id')
    .eq('id', b.appointment_id).eq('patient_id', pid).maybeSingle();
  if (!old) return fail(CANCEL_MSG.not_found);

  // The doctor stays the same because fees differ between doctors.
  const bad = validateRequest({ doctorId: old.doctor_id, date: String(b.date), startTime: String(b.start_time) });
  if (bad) return fail(bad);
  const time = String(b.start_time).length === 5 ? `${b.start_time}:00` : String(b.start_time);
  if (old.appointment_date === b.date && String(old.start_time) === time) return fail('That is the current time. Ask for a different one.');

  const { slots, slotDuration } = await generateSlots(supabaseAdmin, old.doctor_id, b.date);
  const slot = slots.find((s) => s.start_time === time);
  if (!slot?.available) return fail('That slot is not available. Offer another time.', { reason: 'slot_taken' });

  const [h, m] = time.split(':').map(Number);
  const endMin = h * 60 + m + slotDuration;
  const end = `${String(Math.floor(endMin / 60)).padStart(2, '0')}:${String(endMin % 60).padStart(2, '0')}:00`;
  const { data, error } = await supabaseAdmin.rpc('agent_reschedule_appointment', {
    p_old_id: old.id, p_patient_id: pid, p_doctor_id: old.doctor_id, p_appointment_date: b.date, p_start_time: time, p_end_time: end,
    p_serial_no: slot.serial_no, p_scheduled_start: `${b.date}T${time}+06:00`, p_slot_minutes: slotDuration, p_visit_type: 'new', p_reason: 'Rescheduled by patient via Aura',
  });
  if (error) {
    const key = Object.keys(CANCEL_MSG).find((k) => error.message.includes(k));
    return fail(key ? CANCEL_MSG[key] : error.message.includes('already booked') ? 'Slot just taken. Offer another time.' : 'Could not reschedule right now. The original appointment is unchanged.');
  }
  const newId = (data as { id: string }).id;
  if (old.payment_status === 'paid') {
    // The fee was already paid, so the new booking inherits that payment (same doctor, same fee).
    await supabaseAdmin.from('appointments').update({ payment_status: 'paid', paid_amount: old.paid_amount, payment_id: old.payment_id }).eq('id', newId);
    await supabaseAdmin.from('payments').update({ appointment_id: newId }).eq('appointment_id', old.id);
  }
  const mailed = await notifyAppointment('rescheduled', newId, { oldWhen: `${old.appointment_date} ${String(old.start_time).slice(0, 5)}` });
  return { ok: true, appointment_id: newId, ref: newId.slice(0, 8).toUpperCase(), serial_no: slot.serial_no, date: b.date, time: time.slice(0, 5), email_sent: mailed, already_paid: old.payment_status === 'paid' };
}
