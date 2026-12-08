import { describe, it, expect, vi, afterEach } from 'vitest';
import { scheduleError, leaveError, delayError, dobError } from '../../lib/timeRules';
import { generateSlots } from '../../lib/slots';

const today = '2026-12-08';
const full = (start_date: string, end_date = start_date) => ({ type: 'full_day', start_date, end_date });
const part = (start_time: string, end_time: string, d = '2026-12-10') => ({ type: 'partial_day', start_date: d, end_date: d, start_time, end_time });

describe('time rules', () => {
  it('schedule hours', () => {
    expect(scheduleError('09:00', '17:00', 10)).toBeNull();
    expect(scheduleError('18:55', '18:54', 10)).toMatch(/after start/);
    expect(scheduleError('09:00', '09:00', 10)).toMatch(/after start/);
    expect(scheduleError('09:00', '09:05', 10)).toMatch(/shorter/);
    expect(scheduleError('09:00', '17:00', 90)).toMatch(/Slot length/);
  });
  it('leave requests', () => {
    expect(leaveError(full('2026-12-10'), [], today, '12:00')).toBeNull();
    expect(leaveError(full('2026-12-07'), [], today, '12:00')).toMatch(/past/);
    expect(leaveError(full('2026-12-10', '2026-12-09'), [], today, '12:00')).toMatch(/before the start/);
    expect(leaveError(full('2026-12-11'), [full('2026-12-10', '2026-12-12')], today, '12:00')).toMatch(/already have/);
    expect(leaveError(part('10:00', '11:00'), [part('11:00:00', '12:00:00')], today, '12:00')).toBeNull();
    expect(leaveError(part('10:00', '11:30'), [part('11:00:00', '12:00:00')], today, '12:00')).toMatch(/already have/);
    expect(leaveError(part('10:00', '11:00'), [full('2026-12-10')], today, '12:00')).toMatch(/already have/);
    expect(leaveError(part('09:00', '10:00', today), [], today, '12:00')).toMatch(/passed/);
  });
  it('delay and date of birth', () => {
    expect([delayError(0), delayError(600)]).toEqual([null, null]);
    for (const bad of [-5, 601, 1.5, NaN]) expect(delayError(bad)).not.toBeNull();
    expect(dobError('1990-05-01', today)).toBeNull();
    for (const bad of [today, '2030-01-01', '1800-01-01', '2001-02-30', '']) expect(dobError(bad, today)).not.toBeNull();
  });
});

describe('generateSlots and the clock', () => {
  afterEach(() => vi.useRealTimers());
  // every query returns the same chainable stub: one 09:00–11:00 schedule, no leave, breaks or bookings
  const db = {
    from: (table: string) => {
      const row = { start_time: '09:00:00', end_time: '11:00:00', slot_duration_minutes: 60 };
      const result = { data: table === 'doctor_schedules' ? row : [] };
      const q: Record<string, unknown> = { then: (f: (r: unknown) => unknown) => f(result) };
      for (const m of ['select', 'eq', 'lte', 'gte', 'not', 'single']) q[m] = () => q;
      return q;
    },
  };
  const open = async (date: string) => (await generateSlots(db, 'd', date)).slots.map((s) => s.available);

  it('offers nothing in the past', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-08T09:30:00+06:00'));
    expect(await open('2026-12-07')).toEqual([false, false]);
    expect(await open('2026-12-08')).toEqual([false, true]);
    expect(await open('2026-12-09')).toEqual([true, true]);
  });
});

it('keeps a partial day break to a single date', () => {
  expect(leaveError({ type: 'partial_day', start_date: '2030-01-01', end_date: '2030-01-02', start_time: '09:00', end_time: '10:00' }, [], '2029-01-01', '00:00')).toMatch(/single date/);
});
