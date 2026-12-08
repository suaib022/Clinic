import { describe, it, expect } from 'vitest';
import { pickEmail } from '@/lib/patientEmail';

describe('patient contact email', () => {
  it('prefers their own, then the family account, then a relative', () => {
    expect(pickEmail('me@gmail.com', 'parent@gmail.com', [])).toBe('me@gmail.com');
    expect(pickEmail(null, 'parent@gmail.com', [])).toBe('parent@gmail.com');
    expect(pickEmail(null, 'uhid1@patients.clinic.local', [null, 'dad@gmail.com'])).toBe('dad@gmail.com');
  });
  it('never shows a generated placeholder', () => {
    expect(pickEmail('uhid1@patients.clinic.local', 'x@clinic.local', ['y@patients.local'])).toBeNull();
  });
});
