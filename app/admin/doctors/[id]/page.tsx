import React from 'react';
import { redirect, notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage, StatCard, StatusBadge, DataTableCard, EmptyState } from '@/components/admin/ui';
import { updateDoctorFee, addDoctorSchedule, deleteDoctorSchedule } from '../actions';
import SubmitButton from '@/components/admin/SubmitButton';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default async function AdminDoctorDetail(props: { params: Promise<{ id: string }> }) {
  const { role } = await requireRole(['admin', 'doctor', 'compounder']);
  if (role !== 'admin') redirect('/login');
  const { id } = await props.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: doc } = await supabase
    .from('users')
    .select('id, full_name, email, phone, doctors!inner ( doctor_id, consultation_fee )')
    .eq('id', id).eq('role', 'doctor').maybeSingle();
  if (!doc) notFound();
  const info: any = Array.isArray((doc as any).doctors) ? (doc as any).doctors[0] : (doc as any).doctors;

  const today = new Date().toISOString().slice(0, 10);
  const [{ data: schedules }, { data: leaves }, { data: appts }, { count: upcoming }] = await Promise.all([
    supabase.from('doctor_schedules').select('id, day_of_week, start_time, end_time, slot_duration_minutes, is_active').eq('doctor_id', id).order('day_of_week'),
    supabase.from('doctor_leave_requests').select('id, type, start_date, end_date, status, reason').eq('doctor_id', id).order('start_date', { ascending: false }).limit(20),
    supabase.from('appointments').select('id, appointment_date, start_time, status, patient:patients(full_name)').eq('doctor_id', id).order('appointment_date', { ascending: false }).limit(15),
    supabase.from('appointments').select('*', { count: 'exact', head: true }).eq('doctor_id', id).gte('appointment_date', today),
  ]);

  return (
    <AdminPage
      title={doc.full_name ?? 'Doctor'}
      subtitle={`Doctor ID ${info?.doctor_id ?? '—'} · ${doc.email ?? 'no email'}`}
      actions={<a className="btn admin-btn-ghost" href="/admin/doctors">Back to doctors</a>}
    >
      <div className="admin-stat-grid">
        <StatCard label="Consultation fee" value={`৳ ${Number(info?.consultation_fee ?? 0).toLocaleString('en-US')}`} icon="bi-cash" tone="green" hint="Applies to new bookings" />
        <StatCard label="Upcoming appointments" value={upcoming ?? 0} icon="bi-calendar-event" tone="blue" hint={`From ${today}`} />
        <StatCard label="Schedule days" value={(schedules ?? []).filter((s) => s.is_active).length} icon="bi-clock" tone="violet" hint="Active weekly slots" />
      </div>

      <div className="row g-4">
        <div className="col-lg-4">
          <section className="admin-card admin-card-pad mb-4">
            <h2 className="admin-section-title">Consultation fee</h2>
            <form action={updateDoctorFee} className="admin-form">
              <input type="hidden" name="id" value={id} />
              <label htmlFor="fee">Fee (BDT)</label>
              <div className="admin-fee-row">
                <span>৳</span>
                <input id="fee" name="fee" type="number" min={0} max={100000} step="1" required defaultValue={Number(info?.consultation_fee ?? 0)} />
              </div>
              <p className="admin-hint">Changing the fee does not change existing invoices or payments.</p>
              <SubmitButton className="btn admin-btn-primary w-100" pendingLabel="Saving…">Save fee</SubmitButton>
            </form>
          </section>

          <section className="admin-card admin-card-pad">
            <h2 className="admin-section-title">Weekly schedule</h2>
            {schedules && schedules.length > 0 ? (
              <ul className="admin-list">
                {schedules.map((s, i) => (
                  <li key={i}>
                    <span className="fw-medium">{DAYS[s.day_of_week] ?? s.day_of_week}</span>
                    <span className="num">{String(s.start_time).slice(0, 5)} – {String(s.end_time).slice(0, 5)}</span>
                    <span className="small text-muted">{s.slot_duration_minutes} min</span>
                    <StatusBadge status={s.is_active ? 'active' : 'inactive'} />
                    <form action={deleteDoctorSchedule}>
                      <input type="hidden" name="doctor_id" value={id} />
                      <input type="hidden" name="id" value={s.id} />
                      <SubmitButton className="btn btn-sm admin-btn-ghost" pendingLabel="…" confirm="Remove this schedule row?">Remove</SubmitButton>
                    </form>
                  </li>
                ))}
              </ul>
            ) : <EmptyState icon="bi-clock" title="No schedule set" />}
            <form action={addDoctorSchedule} className="admin-form mt-3">
              <input type="hidden" name="doctor_id" value={id} />
              <label htmlFor="day_of_week">Add a day</label>
              <select id="day_of_week" name="day_of_week" required defaultValue="" className="admin-select w-100 mb-2">
                <option value="" disabled>Day</option>
                {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
              </select>
              <div className="d-flex gap-2 mb-2">
                <input name="start_time" type="time" required aria-label="Start time" className="admin-select w-100" />
                <input name="end_time" type="time" required aria-label="End time" className="admin-select w-100" />
              </div>
              <input name="slot_duration_minutes" type="number" min={5} max={60} step={1} defaultValue={10} required aria-label="Slot minutes" className="admin-select w-100 mb-2" />
              <SubmitButton className="btn admin-btn-primary w-100" pendingLabel="Adding…">Add to schedule</SubmitButton>
            </form>
          </section>
        </div>

        <div className="col-lg-8">
          <DataTableCard>
            <div className="admin-card-head admin-card-pad pb-0"><h2>Leave requests</h2></div>
            {leaves && leaves.length > 0 ? (
              <table className="table align-middle admin-table mt-3">
                <thead><tr><th>Type</th><th>Dates</th><th>Reason</th><th>Status</th></tr></thead>
                <tbody>
                  {leaves.map((l) => (
                    <tr key={l.id}>
                      <td className="text-capitalize">{l.type ?? '—'}</td>
                      <td className="num">{l.start_date} → {l.end_date}</td>
                      <td>{l.reason ?? '—'}</td>
                      <td><StatusBadge status={l.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <div className="p-3"><EmptyState icon="bi-calendar-x" title="No leave requests" /></div>}
          </DataTableCard>

          <DataTableCard>
            <div className="admin-card-head admin-card-pad pb-0"><h2>Recent appointments</h2></div>
            {appts && appts.length > 0 ? (
              <table className="table align-middle admin-table mt-3">
                <thead><tr><th>Date</th><th>Time</th><th>Patient</th><th>Status</th></tr></thead>
                <tbody>
                  {appts.map((a: any) => (
                    <tr key={a.id}>
                      <td className="num">{a.appointment_date}</td>
                      <td className="num">{a.start_time ? String(a.start_time).slice(0, 5) : '—'}</td>
                      <td>{a.patient?.full_name ?? '—'}</td>
                      <td><StatusBadge status={a.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <div className="p-3"><EmptyState icon="bi-calendar" title="No appointments yet" /></div>}
          </DataTableCard>
        </div>
      </div>
    </AdminPage>
  );
}
