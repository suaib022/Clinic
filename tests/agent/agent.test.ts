import { describe, it, expect, beforeAll, vi } from 'vitest';
import { normalizePhone, normalizeEmail, normalizeUhid, validDob } from '@/lib/agent/validate';
import { renderMail } from '@/lib/mail/templates';

beforeAll(() => { vi.stubEnv('AGENT_API_SECRET', 'x'.repeat(32)); vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://localhost'); vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'k'); });

describe('validation', () => {
  it('accepts Bangladesh mobiles in common forms', () => {
    for (const p of ['01712345678', '+8801712345678', '8801712345678', '017 1234-5678']) expect(normalizePhone(p)).toBe('01712345678');
  });
  it('rejects bad mobiles', () => {
    for (const p of ['0171234567', '02712345678', '017123456789', 'abc', '']) expect(normalizePhone(p)).toBeNull();
  });
  it('checks email, uhid and dob', () => {
    expect(normalizeEmail(' Ali@Gmail.COM ')).toBe('ali@gmail.com');
    expect(normalizeEmail('ali@gmail')).toBeNull();
    expect(normalizeUhid('uhid 12345678')).toBe('UHID12345678');
    expect(normalizeUhid('UHID123')).toBeNull();
    expect(validDob('1990-05-01', '2026-12-09')).toBe('1990-05-01');
    expect(validDob('2030-01-01', '2026-12-09')).toBeNull();
  });
});

describe('tokens', () => {
  it('round-trips, expires and rejects tampering or wrong purpose', async () => {
    const { signToken, readToken } = await import('@/lib/agent/auth');
    const t = signToken('verified', 'abc', 60000);
    expect(readToken(t, 'verified')).toBe('abc');
    expect(readToken(t, 'pay')).toBeNull();
    expect(readToken(t + 'x', 'verified')).toBeNull();
    expect(readToken(signToken('pay', 'abc', -1), 'pay')).toBeNull();
  });
});

describe('identity check', () => {
  it('counts matches and ignores case, spacing and phone prefix', async () => {
    const { countMatches } = await import('@/lib/agent/patients');
    const p = { id: '1', uhid: 'UHID12345678', full_name: 'Karim Uddin', email: 'k@x.com', mobile_no: '+8801712345678', dob: '1990-05-01' };
    expect(countMatches(p, { name: ' karim  UDDIN', dob: '1990-05-01' })).toEqual({ given: 2, matched: 2 });
    expect(countMatches(p, { phone: '01712345678', dob: '1990-05-02' })).toEqual({ given: 2, matched: 1 });
  });
});

describe('emails', () => {
  const base = { patientName: 'Karim', doctorName: 'Dr. Rahman', dateLabel: 'Sat, 12 Dec 2026', timeLabel: '10:30 AM', serialNo: 3, reference: 'AB12CD34', loginUrl: 'https://x/login' };
  it('welcome has UHID, PIN and pay link', () => {
    const m = renderMail('welcome', { ...base, uhid: 'UHID12345678', pin: '482913', fee: 800, payLink: 'https://x/pay/t' });
    expect(m.html).toContain('UHID12345678'); expect(m.html).toContain('482913'); expect(m.html).toContain('https://x/pay/t');
  });
  it('escapes patient text and omits pay block when paid', () => {
    const m = renderMail('booked', { ...base, patientName: '<b>x</b>' });
    expect(m.html).not.toContain('<b>x</b>'); expect(m.html).not.toContain('Pay now');
  });
  it('reschedule shows old time, cancel has no pay button', () => {
    expect(renderMail('rescheduled', { ...base, oldWhen: '2026-12-10 09:00' }).html).toContain('2026-12-10 09:00');
    expect(renderMail('cancelled', { ...base, payLink: 'https://x/pay/t' }).html).not.toContain('Pay now');
  });
});
