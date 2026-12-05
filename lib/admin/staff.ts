import { randomBytes, randomInt } from 'node:crypto';

// Staff roles an admin can create. 'technician' is the database value for lab staff (label only for now).
export const STAFF_ROLES = ['doctor', 'compounder', 'technician'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];
export const STAFF_LABEL: Record<StaffRole, string> = { doctor: 'Doctor', compounder: 'Compounder', technician: 'Lab staff' };

// Temporary password: no ambiguous characters, always mixed case, digits and symbols.
export function tempPassword(length = 14): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%&*';
  const all = letters + lower + digits + symbols;
  const pick = (s: string) => s[randomInt(s.length)];
  const chars = [pick(letters), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < length) chars.push(pick(all));
  // Fisher-Yates shuffle so the required classes are not always at the front.
  for (let i = chars.length - 1; i > 0; i--) { const j = randomInt(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  return chars.join('');
}

export const newDoctorCode = () => `DOC-${randomBytes(3).readUIntBE(0, 3) % 900000 + 100000}`;
export const isStaffRole = (v: string): v is StaffRole => (STAFF_ROLES as readonly string[]).includes(v);
