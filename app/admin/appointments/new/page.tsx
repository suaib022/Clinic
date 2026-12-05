import React from 'react';
import { redirect } from 'next/navigation';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireRole } from '@/lib/auth/requireRole';
import { generateSlots } from '@/lib/slots';
import { AdminPage, EmptyState } from '@/components/admin/ui';
import { ilikeTerm } from '@/lib/admin/listParams';
import { UUID, DATE } from '@/lib/admin/booking';
import { adminBookAction } from '../booking-actions';
import SlotPicker from '../slot-picker';
import { todayDhaka } from '@/lib/format';

export default async function AdminNewAppointment(props: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { role } = await requireRole(['admin']);
  if (role !== 'admin') redirect('/login');
  const sp = await props.searchParams;
  const q = (sp.q ?? '').trim().slice(0, 100);
  const patientId = UUID.test(sp.patient ?? '') ? sp.patient! : '';
  const doctorId = UUID.test(sp.doctor ?? '') ? sp.doctor! : '';
  const date = DATE.test(sp.date ?? '') ? sp.date! : todayDhaka();

  const [{ data: doctors }, { data: patients }, { data: patient }] = await Promise.all([
    supabaseAdmin.from('users').select('id, full_name').eq('role', 'doctor').order('full_name').limit(1000),
    q ? supabaseAdmin.from('patients').select('id, full_name, uhid, mobile_no').or(`full_name.ilike.${ilikeTerm(q)},uhid.ilike.${ilikeTerm(q)},mobile_no.ilike.${ilikeTerm(q)}`).limit(15) : Promise.resolve({ data: [] as any[] }),
    patientId ? supabaseAdmin.from('patients').select('id, full_name, uhid').eq('id', patientId).maybeSingle() : Promise.resolve({ data: null as any }),
  ]);
  const slots = doctorId && date ? await generateSlots(supabaseAdmin, doctorId, date) : { slots: [], message: '', slotDuration: 10 };

  return (
    <AdminPage title="New appointment" subtitle="Book a slot for an existing patient, using the same availability rules as online booking."
      actions={<a className="btn admin-btn-ghost" href="/admin/appointments">Back to appointments</a>}>
      {sp.error && <div className="admin-alert error">{sp.error}</div>}
      <div className="row g-4">
        <div className="col-lg-5">
          <section className="admin-card admin-card-pad mb-4">
            <h2 className="admin-section-title">1. Find the patient</h2>
            <form method="get" className="admin-toolbar mb-3">
              <input type="hidden" name="doctor" value={doctorId} />
              <input type="hidden" name="date" value={date} />
              <div className="admin-search flex-grow-1"><i className="bi bi-search" aria-hidden="true" /><input name="q" defaultValue={q} placeholder="Name, UHID or phone" aria-label="Search patients" /></div>
              <button className="btn admin-btn-primary" type="submit">Search</button>
            </form>
            {patient && <p className="admin-alert ok mb-3">Selected: <strong>{patient.full_name}</strong> · {patient.uhid}</p>}
            {q && (patients ?? []).length === 0 && <EmptyState icon="bi-person-x" title="No patient matches" />}
            <ul className="admin-list">
              {(patients ?? []).map((p: any) => (
                <li key={p.id}>
                  <span className="fw-medium">{p.full_name}</span>
                  <span className="num small text-muted">{p.uhid}</span>
                  <span className="num small text-muted">{p.mobile_no ?? ''}</span>
                  <a className="btn btn-sm admin-btn-ghost" href={`?patient=${p.id}&doctor=${doctorId}&date=${date}`}>Select</a>
                </li>
              ))}
            </ul>
          </section>
          <section className="admin-card admin-card-pad">
            <h2 className="admin-section-title">2. Doctor and date</h2>
            <form method="get" className="admin-form">
              <input type="hidden" name="patient" value={patientId} />
              <label htmlFor="doctor">Doctor</label>
              <select id="doctor" name="doctor" defaultValue={doctorId} className="admin-select w-100 mb-3" required>
                <option value="" disabled>Choose a doctor</option>
                {(doctors ?? []).map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
              </select>
              <label htmlFor="date">Date</label>
              <input id="date" type="date" name="date" min={todayDhaka()} defaultValue={date} className="admin-select w-100 mb-3" required />
              <button className="btn admin-btn-primary w-100" type="submit">Show free times</button>
            </form>
          </section>
        </div>
        <div className="col-lg-7">
          <section className="admin-card admin-card-pad">
            <h2 className="admin-section-title">3. Choose a time</h2>
            {!patientId || !doctorId ? (
              <EmptyState icon="bi-clock" title="Select a patient and a doctor first" />
            ) : (
              <form action={adminBookAction} className="admin-form">
                <input type="hidden" name="patient_id" value={patientId} />
                <input type="hidden" name="doctor_id" value={doctorId} />
                <input type="hidden" name="date" value={date} />
                <SlotPicker slots={slots.slots} message={slots.message} />
                <button className="btn admin-btn-primary w-100 mt-4" type="submit">Book this time</button>
              </form>
            )}
          </section>
        </div>
      </div>
    </AdminPage>
  );
}
