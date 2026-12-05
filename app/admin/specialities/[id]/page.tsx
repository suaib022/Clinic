import React from 'react';
import SubmitButton from '@/components/admin/SubmitButton';
import { redirect, notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage, StatCard, DataTableCard, EmptyState } from '@/components/admin/ui';
import { renameSpeciality, deleteSpeciality, assignDoctorToSpeciality, removeDoctorFromSpeciality } from '../actions';

export default async function AdminSpecialityDetail(props: { params: Promise<{ id: string }> }) {
  const { role } = await requireRole(['admin', 'doctor', 'compounder']);
  if (role !== 'admin') redirect('/login');
  const { id } = await props.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: dept } = await supabase.from('specialities').select('id, name').eq('id', id).maybeSingle();
  if (!dept) notFound();

  const { data: links } = await supabaseAdmin.from('doctor_specialities').select('doctor_id').eq('speciality_id', id);
  const doctorIds = (links ?? []).map((l) => l.doctor_id);

  const [{ data: members }, { data: allDoctors }] = await Promise.all([
    doctorIds.length
      ? supabaseAdmin.from('users').select('id, full_name, email, doctors ( doctor_id, consultation_fee )').in('id', doctorIds).order('full_name')
      : Promise.resolve({ data: [] as any[] }),
    supabaseAdmin.from('users').select('id, full_name').eq('role', 'doctor').order('full_name').limit(1000),
  ]);

  const since = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const { count: recent } = doctorIds.length
    ? await supabaseAdmin.from('appointments').select('*', { count: 'exact', head: true }).in('doctor_id', doctorIds).gte('appointment_date', since)
    : { count: 0 };

  const assigned = new Set(doctorIds);
  const available = (allDoctors ?? []).filter((d) => !assigned.has(d.id));

  return (
    <AdminPage
      title={dept.name}
      subtitle="Department detail"
      actions={<a className="btn admin-btn-ghost" href="/admin/specialities">Back to departments</a>}
    >
      <div className="admin-stat-grid">
        <StatCard label="Doctors" value={doctorIds.length} icon="bi-person-badge" tone="violet" hint="Assigned to this department" />
        <StatCard label="Appointments (30 days)" value={recent ?? 0} icon="bi-calendar-check" tone="blue" hint="For this department's doctors" />
      </div>

      <div className="row g-4">
        <div className="col-lg-4">
          <section className="admin-card admin-card-pad mb-4">
            <h2 className="admin-section-title">Rename</h2>
            <form action={renameSpeciality} className="admin-form">
              <input type="hidden" name="id" value={id} />
              <input name="name" required minLength={2} maxLength={80} defaultValue={dept.name} className="admin-select w-100 mb-3" aria-label="Department name" />
              <button className="btn admin-btn-primary w-100" type="submit">Save name</button>
            </form>
          </section>
          <section className="admin-card admin-card-pad mb-4">
            <h2 className="admin-section-title">Add doctor</h2>
            <form action={assignDoctorToSpeciality} className="admin-form">
              <input type="hidden" name="speciality_id" value={id} />
              <select name="doctor_id" required className="admin-select w-100 mb-3" aria-label="Doctor to add" defaultValue="">
                <option value="" disabled>Choose a doctor</option>
                {available.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
              </select>
              <SubmitButton className="btn admin-btn-primary w-100" pendingLabel="Adding…" disabled={available.length === 0}>Add to department</SubmitButton>
            </form>
          </section>
          <section className="admin-card admin-card-pad">
            <h2 className="admin-section-title">Delete department</h2>
            <p className="admin-hint">Only possible when no doctors are assigned.</p>
            <form action={deleteSpeciality}>
              <input type="hidden" name="id" value={id} />
              <SubmitButton className="btn w-100 admin-btn-danger" pendingLabel="Deleting…" disabled={doctorIds.length > 0} confirm="Delete this department? This cannot be undone.">Delete department</SubmitButton>
            </form>
          </section>
        </div>

        <div className="col-lg-8">
          <DataTableCard>
            <div className="admin-card-head admin-card-pad pb-0"><h2>Doctors in this department</h2></div>
            {members && members.length > 0 ? (
              <table className="table align-middle admin-table mt-3">
                <thead><tr><th>Doctor</th><th>Doctor ID</th><th className="text-end">Fee</th><th className="text-end">Remove</th></tr></thead>
                <tbody>
                  {members.map((m: any) => {
                    const info = Array.isArray(m.doctors) ? m.doctors[0] : m.doctors;
                    return (
                      <tr key={m.id}>
                        <td className="fw-medium">{m.full_name}</td>
                        <td className="num">{info?.doctor_id ?? '—'}</td>
                        <td className="text-end num">৳ {Number(info?.consultation_fee ?? 0).toLocaleString('en-US')}</td>
                        <td className="text-end">
                          <form action={removeDoctorFromSpeciality} className="d-inline">
                            <input type="hidden" name="speciality_id" value={id} />
                            <input type="hidden" name="doctor_id" value={m.id} />
                            <SubmitButton className="btn btn-sm admin-btn-ghost" pendingLabel="Removing…" confirm="Remove this doctor from the department?">Remove</SubmitButton>
                          </form>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : <div className="p-3"><EmptyState icon="bi-person-x" title="No doctors yet" text="Add doctors using the form on the left." /></div>}
          </DataTableCard>
        </div>
      </div>
    </AdminPage>
  );
}
