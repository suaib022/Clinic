import { describe, it, expect } from 'vitest';
import { adminNextStatuses, statusRpc, APPOINTMENT_STATUSES } from '../../lib/appointmentStatus';

describe('admin status change', () => {
  it('offers check-in only on the visit day', () => {
    expect(adminNextStatuses('scheduled', true)).toContain('checked_in');
    expect(adminNextStatuses('scheduled', false)).not.toContain('checked_in');
    expect(adminNextStatuses('completed', true)).toEqual([]);
  });
  it('every offered change has a database function, except hold -> scheduled', () => {
    for (const from of APPOINTMENT_STATUSES) {
      for (const to of adminNextStatuses(from, true)) {
        if (from === 'hold' && to === 'scheduled') expect(statusRpc(from, to, 'x', true)).toBeNull();
        else expect(statusRpc(from, to, 'x', true), `${from}->${to}`).not.toBeNull();
      }
    }
  });
  it('uses the notifying functions for today', () => {
    expect(statusRpc('scheduled', 'checked_in', 'x', true)?.fn).toBe('dss_check_in');
    expect(statusRpc('scheduled', 'no_show', 'x', true)?.fn).toBe('dss_mark_no_show');
    expect(statusRpc('scheduled', 'no_show', 'x', false)?.fn).toBe('mark_no_show');
  });
});
