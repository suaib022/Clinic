/** Addresses we generate for patients without one (…@patients.clinic.local) are not mailboxes. */
const real = (e: string | null | undefined) => (e && e.includes('@') && !/\.local$/i.test(e.trim()) ? e.trim() : null);

/** The patient's own address, else the family account's (the login they are under), else a relative's. */
export function pickEmail(own: string | null, account: string | null | undefined, family: (string | null)[]): string | null {
  return real(own) ?? real(account) ?? family.map(real).find(Boolean) ?? null;
}
