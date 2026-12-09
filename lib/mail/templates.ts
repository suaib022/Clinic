// HTML emails in the clinic's look: navy header, cyan accent, white card. Table layout so mail apps render it.
export type MailKind = 'welcome' | 'booked' | 'rescheduled' | 'cancelled';

export type MailData = {
  patientName: string;
  doctorName?: string;
  dateLabel?: string; // e.g. "Sat, 12 Dec 2026"
  timeLabel?: string; // e.g. "10:30 AM"
  serialNo?: number | string;
  reference?: string;
  uhid?: string;
  pin?: string;
  fee?: number;
  payLink?: string; // absent when already paid
  loginUrl: string;
  oldWhen?: string; // for reschedule: previous date and time
};

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const NAVY = '#0E1954', CYAN = '#24BCE7';

const row = (k: string, v: unknown) =>
  v === undefined || v === '' ? '' :
  `<tr><td style="padding:8px 0;color:#5b6477;font-size:14px;width:38%">${k}</td><td style="padding:8px 0;color:${NAVY};font-size:15px;font-weight:600">${esc(v)}</td></tr>`;

const button = (href: string, label: string) =>
  `<a href="${esc(href)}" style="display:inline-block;background:${CYAN};color:${NAVY};text-decoration:none;font-weight:700;padding:13px 26px;border-radius:8px;font-size:15px">${esc(label)}</a>`;

function shell(title: string, intro: string, body: string): string {
  return `<!doctype html><html><body style="margin:0;background:#f3f6fb;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#fff;border-radius:12px;overflow:hidden">
<tr><td style="background:${NAVY};padding:22px 28px"><span style="color:#fff;font-size:20px;font-weight:700">Intelligent Clinic</span><span style="display:block;height:3px;width:44px;background:${CYAN};margin-top:8px"></span></td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 10px;color:${NAVY};font-size:22px">${esc(title)}</h1>
<p style="margin:0 0 18px;color:#333;font-size:15px;line-height:1.55">${intro}</p>${body}
</td></tr>
<tr><td style="background:#f3f6fb;padding:16px 28px;color:#7a8296;font-size:12px">This is an automated message from the clinic. Please do not reply. For help, contact the clinic desk.</td></tr>
</table></td></tr></table></body></html>`;
}

const card = (inner: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #dbe4f0;border-left:4px solid ${CYAN};border-radius:8px;padding:6px 16px;margin:0 0 20px"><tbody>${inner}</tbody></table>`;

const payBlock = (d: MailData) => d.payLink
  ? `<p style="margin:0 0 14px;color:#333;font-size:14px">Consultation fee: <b>৳${esc(d.fee)}</b>. You can pay online now with the button below, or at the clinic.</p>${button(d.payLink, 'Pay now')}<p style="margin:14px 0 0;color:#7a8296;font-size:12px">The link opens the secure payment page. Your appointment is marked paid automatically.</p>`
  : '';

export function renderMail(kind: MailKind, d: MailData): { subject: string; html: string } {
  const details = row('Doctor', d.doctorName) + row('Date', d.dateLabel) + row('Time', d.timeLabel) + row('Serial no.', d.serialNo) + row('Reference', d.reference);

  if (kind === 'welcome') {
    return {
      subject: 'Welcome to Intelligent Clinic: your login details',
      html: shell(`Welcome, ${d.patientName}`, 'Your patient profile is ready. Use these details to sign in and see your appointments, queue position and records.',
        card(row('Patient ID (UHID)', d.uhid) + row('Your PIN', d.pin)) +
        `<p style="margin:0 0 18px;color:#b45309;font-size:13px">Keep this PIN private. Sign in with your email, mobile number or UHID and this PIN, then change it from Settings.</p>` +
        `<p style="margin:0 0 18px">${button(d.loginUrl, 'Sign in')}</p>` +
        (d.doctorName ? `<h3 style="margin:22px 0 8px;color:${NAVY}">Your appointment</h3>${card(details)}${payBlock(d)}` : '')),
    };
  }
  if (kind === 'booked') {
    return {
      subject: `Appointment confirmed: ${d.dateLabel} ${d.timeLabel}`,
      html: shell('Your appointment is confirmed', `Hello ${esc(d.patientName)}, your appointment is booked.`, card(details) + payBlock(d)),
    };
  }
  if (kind === 'rescheduled') {
    return {
      subject: `Appointment moved to ${d.dateLabel} ${d.timeLabel}`,
      html: shell('Your appointment was rescheduled', `Hello ${esc(d.patientName)}, your appointment has a new time${d.oldWhen ? ` (it was ${esc(d.oldWhen)})` : ''}. The doctor and fee are unchanged.`, card(details) + payBlock(d)),
    };
  }
  return {
    subject: 'Your appointment was cancelled',
    html: shell('Appointment cancelled', `Hello ${esc(d.patientName)}, this appointment has been cancelled.`, card(details) +
      `<p style="margin:0;color:#333;font-size:14px">You can book a new time any time from our website or by asking Aura. If you already paid online, the clinic desk will help with the refund.</p>`),
  };
}
