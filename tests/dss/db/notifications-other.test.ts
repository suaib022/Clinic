// Notification sources outside the main queue flow: walk-in, session end, schedule cancellation, rebook, refund.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { seed, resetTestDoctors, signIn, book, key, db, closeDb, dhakaDate, type Seed } from '../../../scripts/dss/testkit';

let s: Seed;
let admin: SupabaseClient, compA1: SupabaseClient, patient1: SupabaseClient;
const day = 86_400_000;
const from = new Date(Date.now() + 40 * day), to = new Date(Date.now() + 41 * day);
const iso = dhakaDate; // appointment dates are Dhaka dates

async function notes(userId: string, type: string) {
  const { rows } = await db().query('select title, body, link, read_at from notifications where user_id = $1 and type = $2', [userId, type]);
  return rows as { title: string; body: string; link: string | null; read_at: string | null }[];
}
/** Removes only what this file creates (the future dates of doctor B). */
async function cleanFuture() {
  const c = await db().connect();
  try {
    await c.query('begin');
    await c.query('set local session_replication_role = replica');
    const ids = `(select id from appointments where doctor_id = $1 and appointment_date >= $2)`;
    const args = [s.users.doctorB, iso(new Date(Date.now() + 39 * day))];
    for (const t of ['patient_notifications', 'notifications', 'queue_events']) await c.query(`delete from ${t} where appointment_id in ${ids}`, args);
    await c.query(`delete from appointments where doctor_id = $1 and appointment_date >= $2`, args);
    await c.query(`delete from doctor_leave_requests where doctor_id = $1 and start_date >= $2`, args);
    await c.query('commit');
  } finally {
    c.release();
  }
}

beforeAll(async () => {
  s = await seed();
  await resetTestDoctors([s.users.doctorA, s.users.doctorB]);
  await cleanFuture();
  await db().query('delete from notifications where user_id = any($1)', [Object.values(s.users)]);
  [admin, compA1, patient1] = await Promise.all([signIn('admin'), signIn('compA1'), signIn('patient1')]);
});
afterAll(async () => {
  await resetTestDoctors([s.users.doctorA, s.users.doctorB]);
  await cleanFuture();
  await db().query('delete from notifications where user_id = any($1)', [Object.values(s.users)]);
  await closeDb();
});

describe('other notification sources', () => {
  it('walk-in: the account owner is told they are checked in', async () => {
    const r = await compA1.rpc('dss_walk_in', { p_doctor_id: s.users.doctorA, p_patient_id: s.patients.p1, p_visit_type: 'new', p_level: 0, p_reason: '', p_request_key: key() });
    expect(r.error).toBeNull();
    expect(await notes(s.users.patient1, 'checked_in')).toHaveLength(1);
  });

  it('session end tells the other compounder how many are unresolved', async () => {
    expect((await compA1.rpc('dss_session_start', { p_doctor_id: s.users.doctorA, p_request_key: key() })).error).toBeNull();
    expect((await compA1.rpc('dss_session_end', { p_doctor_id: s.users.doctorA, p_request_key: key() })).error).toBeNull();
    const n = await notes(s.users.compA2, 'session_ended');
    expect(n).toHaveLength(1);
    expect(n[0].body).toMatch(/unresolved|resolved/);
    expect(await notes(s.users.compA1, 'session_ended')).toHaveLength(0);
  });

  it('schedule cancellation, rebooking and refund each notify the patient once, with a link', async () => {
    const a1 = await book(s.patients.p1, s.users.doctorB, 1, from);
    const a2 = await book(s.patients.p1b, s.users.doctorB, 2, new Date(from.getTime() + 600_000));
    await db().query('update appointments set paid_amount = 500 where id = any($1)', [[a1, a2]]);
    const c = await admin.rpc('doctor_cancel_schedule', { p_start_date: iso(from), p_end_date: iso(from), p_reason: 'Test leave', p_doctor_id: s.users.doctorB });
    expect(c.error).toBeNull();
    const cancelled = await notes(s.users.patient1, 'doctor_cancellation');
    expect(cancelled).toHaveLength(2);
    expect(cancelled.every((n) => n.link === '/patient/appointments' && n.read_at === null)).toBe(true);

    const rb = await patient1.rpc('rebook_cancelled_appointment', { p_old_appointment_id: a1, p_new_doctor_id: s.users.doctorB, p_new_date: iso(to), p_new_time: '10:00' });
    expect(rb.error).toBeNull();
    expect(await notes(s.users.patient1, 'rebooked')).toHaveLength(1);

    const rf = await patient1.rpc('process_patient_refund', { p_appointment_id: a2, p_refund_reason: 'Test' });
    expect(rf.error).toBeNull();
    expect(await notes(s.users.patient1, 'refund_processed')).toHaveLength(1);
  });
});
