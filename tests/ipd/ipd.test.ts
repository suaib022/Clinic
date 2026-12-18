import { describe, it, expect } from 'vitest';
import { homeFor } from '@/lib/auth/home';
import { humanDuration, minutesSince, TRIAGE, TRIAGE_TARGET_MIN, STARTER_LAYOUT } from '@/lib/ipd/constants';

describe('lab staff role', () => {
  it('sends lab staff (database value lab_staff) to the lab dashboard', () => {
    expect(homeFor('lab_staff')).toBe('/lab/dashboard');
    expect(homeFor('technician')).toBe('/lab/dashboard');
  });
});

describe('inpatient and emergency helpers', () => {
  it('formats durations for the bed board', () => {
    expect(humanDuration(5)).toBe('5 min');
    expect(humanDuration(125)).toBe('2 h 5 min');
    expect(humanDuration(60 * 72)).toBe('3 days');
  });
  it('never returns negative minutes', () => {
    expect(minutesSince(new Date(Date.now() + 60_000).toISOString())).toBe(0);
    expect(minutesSince(null)).toBe(0);
  });
  it('orders triage targets from most to least urgent', () => {
    const targets = TRIAGE.map((t) => TRIAGE_TARGET_MIN[t]);
    expect([...targets].sort((a, b) => a - b)).toEqual(targets);
  });
  it('starter layout has 50 beds with unique ward names and prefixes', () => {
    expect(STARTER_LAYOUT.reduce((s, w) => s + w.beds, 0)).toBe(50);
    expect(new Set(STARTER_LAYOUT.map((w) => w.name)).size).toBe(STARTER_LAYOUT.length);
    expect(new Set(STARTER_LAYOUT.map((w) => w.prefix)).size).toBe(STARTER_LAYOUT.length);
  });
});
