// Input checks for the Aura agent routes. The agent re-asks when one of these returns a message.
import { dobError } from '@/lib/timeRules';

/** Bangladesh mobile: 11 digits, 01 then 3-9. Accepts +880 / 880 / spaces / dashes. Returns the 11-digit form. */
export function normalizePhone(raw: unknown): string | null {
  let d = String(raw ?? '').replace(/[\s-]/g, '');
  if (d.startsWith('+880')) d = '0' + d.slice(4);
  else if (d.startsWith('880')) d = '0' + d.slice(3);
  return /^01[3-9]\d{8}$/.test(d) ? d : null;
}

/** The format stored in patients.mobile_no (same as the website form). */
export const toStoredPhone = (local11: string) => `+88${local11}`;

export function normalizeEmail(raw: unknown): string | null {
  const e = String(raw ?? '').trim().toLowerCase();
  return e.length <= 254 && /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(e) ? e : null;
}

export const normalizeUhid = (raw: unknown) => {
  const u = String(raw ?? '').replace(/[\s-]/g, '').toUpperCase();
  return /^UHID\d{8}$/.test(u) ? u : null;
};

export const cleanName = (raw: unknown) => {
  const n = String(raw ?? '').trim().replace(/\s+/g, ' ');
  return /^[\p{L} .'-]{2,80}$/u.test(n) ? n : null;
};

export function validDob(raw: unknown, today: string): string | null {
  const s = String(raw ?? '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !dobError(s, today) ? s : null;
}
