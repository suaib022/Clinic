import React from 'react';
import { redirect, notFound } from 'next/navigation';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireRole } from '@/lib/auth/requireRole';
import { generateSlots } from '@/lib/slots';
import { AdminPage, EmptyState, StatusBadge } from '@/components/admin/ui';
import { UUID, DATE } from '@/lib/admin/booking';
import { adminRescheduleAction } from '../../booking-actions';
import SlotPicker from '../../slot-picker';
import { todayDhaka } from '@/lib/format';

export default async function AdminReschedule(props: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { role } = await requireRole(['admin']);
  if (role !== 'admin') redirect('/login');
  const { id } = await props.params;
  if (!UUID.test(id)) notFound();
  const sp = await props.searchParams;

  const { data: appt } = await supabaseAdmin
    .from('appointments')
    .select('id, appointment_date, start_time, status, doctor_id, patient:patients ( full_name, uhid ), doctor:users!appointments_doctor_id_fkey ( full_name )')
    .eq('id', id).maybeSingle();
  if (!appt) notFound();
  const movable = !['completed', 'cancelled', 'no_show', 'no-show'].includes(String(appt.status));

  const doctorId = UUID.test(sp.doctor ?? '') ? sp.doctor! : appt.doctor_id;
  const date = DATE.test(sp.date ?? '') ? sp.date! : todayDhaka();
  const { data: doctors } = await supabaseAdmin.from('users').select('id, full_name').eq('role', 'doctor').order('full_name').limit(1000);
  const slots = movable ? await generateSlots(supabaseAdmin, doctorId, date) : { slots: [], message: '', slotDuration: 10 };
  const patient: any = appt.patient;
  const currentDoctor: any = appt.doctor;

  return (
    <AdminPage title="Reschedule appointment" subtitle={`${patient?.full_name ?? 'Patient'} · ${patient?.uhid ?? ''}`}
      actions={<a className="btn admin-btn-ghost" href="/admin/appointments">Back to appointments</a>}>
      {sp.error && <div className="admin-alert error">{sp.error}</div>}
      <div className="row g-4">
        <div className="col-lg-5">
          <section className="admin-card admin-card-pad mb-4">
            <h2 className="admin-section-title">Current booking</h2>
            <dl className="admin-dl">
              <div><dt>Doctor</dt><dd>{currentDoctor?.full_name ?? '—'}</dd></div>
              <div><dt>Date</dt><dd className="num">{appt.appointment_date}</dd></div>
              <div><dt>Time</dt><dd className="num">{appt.start_time ? String(appt.start_time).slice(0, 5) : '—'}</dd></div>
              <div><dt>Status</dt><dd><StatusBadge status={appt.status} /></dd></div>
            </dl>
            {!movable && <div className="mt-3"><EmptyState icon="bi-lock" title="This appointment can no longer be moved" /></div>}
          </section>
          {movable && (
            <section className="admin-card admin-card-pad">
              <h2 className="admin-section-title">New doctor and date</h2>
              <form method="get" className="admin-form">
                <label htmlFor="doctor">Doctor</label>
                <select id="doctor" name="doctor" defaultValue={doctorId} className="admin-select w-100 mb-3">
                  {(doctors ?? []).map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
                </select>
                <label htmlFor="date">Date</label>
                <input id="date" type="date" name="date" min={todayDhaka()} defaultValue={date} className="admin-select w-100 mb-3" />
                <button className="btn admin-btn-primary w-100" type="submit">Show free times</button>
              </form>
            </section>
          )}
        </div>
        <div className="col-lg-7">
          {movable && (
            <section className="admin-card admin-card-pad">
              <h2 className="admin-section-title">Choose the new time</h2>
              <form action={adminRescheduleAction} className="admin-form">
                <input type="hidden" name="appointment_id" value={id} />
                <input type="hidden" name="doctor_id" value={doctorId} />
                <input type="hidden" name="date" value={date} />
                <SlotPicker slots={slots.slots} message={slots.message} />
                <button className="btn admin-btn-primary w-100 mt-4" type="submit">Move appointment</button>
                <p className="admin-hint mt-2">The original booking is cancelled only after the new time is confirmed available.</p>
              </form>
            </section>
          )}
        </div>
      </div>
    </AdminPage>
  );
}
