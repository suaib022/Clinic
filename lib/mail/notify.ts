// Sends the patient's emails through an n8n webhook that holds the Gmail connection.
// Never throws: a mail problem must not undo a booking. Does nothing until MAIL_WEBHOOK_URL is set.
import { supabaseAdmin } from '@/lib/supabase/admin';
import { signToken } from '@/lib/agent/auth';
import { renderMail, type MailKind } from './templates';

const PLACEHOLDER = /@patients\.clinic\.local$/i;
const appUrl = () => (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');

export async function sendMail(to: string, subject: string, html: string): Promise<boolean> {
  const url = process.env.MAIL_WEBHOOK_URL;
  if (!url || !to || PLACEHOLDER.test(to)) return false;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-mail-secret': process.env.MAIL_WEBHOOK_SECRET ?? '' },
      body: JSON.stringify({ to, subject, html }),
      signal: AbortSignal.timeout(15000),
    });
    return res.ok;
  } catch (e) {
    console.error('[mail] send failed', (e as Error).message);
    return false;
  }
}

const dayLabel = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const timeLabel = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

type Opts = { pin?: string; oldWhen?: string };

/** Loads the appointment and mails the patient. kind 'welcome' is for new accounts (includes the PIN). */
export async function notifyAppointment(kind: MailKind, appointmentId: string, opts: Opts = {}): Promise<boolean> {
  try {
    const { data: a } = await supabaseAdmin
      .from('appointments')
      .select('id, patient_id, doctor_id, appointment_date, start_time, serial_no, payment_status, status')
      .eq('id', appointmentId).maybeSingle();
    if (!a) return false;
    const [{ data: p }, { data: u }, { data: d }] = await Promise.all([
      supabaseAdmin.from('patients').select('full_name, email, uhid').eq('id', a.patient_id).single(),
      supabaseAdmin.from('users').select('full_name').eq('id', a.doctor_id).single(),
      supabaseAdmin.from('doctors').select('consultation_fee').eq('id', a.doctor_id).single(),
    ]);
    if (!p?.email) return false;
    const unpaid = a.payment_status !== 'paid' && kind !== 'cancelled';
    const doctorName = (u?.full_name ?? '').replace(/^dr\.?\s+/i, '');
    const mail = renderMail(kind, {
      patientName: p.full_name,
      doctorName: doctorName ? `Dr. ${doctorName}` : undefined,
      dateLabel: dayLabel(a.appointment_date),
      timeLabel: timeLabel(String(a.start_time)),
      serialNo: a.serial_no,
      reference: a.id.slice(0, 8).toUpperCase(),
      uhid: p.uhid,
      pin: opts.pin,
      fee: Number(d?.consultation_fee || 0) || undefined,
      payLink: unpaid && process.env.AGENT_API_SECRET ? `${appUrl()}/pay/${signToken('pay', a.id, 7 * 24 * 3600 * 1000)}` : undefined,
      loginUrl: `${appUrl()}/login`,
      oldWhen: opts.oldWhen,
    });
    return sendMail(p.email, mail.subject, mail.html);
  } catch (e) {
    console.error('[mail] notify failed', (e as Error).message);
    return false;
  }
}

/** Login details only (used when a new patient was registered but the slot could not be booked). */
export async function notifyWelcomeOnly(patientId: string, pin: string): Promise<boolean> {
  const { data: p } = await supabaseAdmin.from('patients').select('full_name, email, uhid').eq('id', patientId).single();
  if (!p?.email) return false;
  const mail = renderMail('welcome', { patientName: p.full_name, uhid: p.uhid, pin, loginUrl: `${appUrl()}/login` });
  return sendMail(p.email, mail.subject, mail.html);
}
