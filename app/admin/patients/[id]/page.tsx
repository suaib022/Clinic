import React from 'react';
import { redirect, notFound } from 'next/navigation';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage, StatCard, StatusBadge, DataTableCard, EmptyState } from '@/components/admin/ui';
import AutoFilterForm from '@/components/AutoFilterForm';
import PatientViewTracker from '@/components/PatientViewTracker';
export default async function AdminPatientDetail(props: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { role } = await requireRole(['admin', 'doctor', 'compounder']);
  if (role !== 'admin') redirect('/login');
  const { id } = await props.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const sp = await props.searchParams;
  // One-time PIN from registration (cookie is short-lived and httpOnly).
  const flash = (await cookies()).get('flash_patient_pin')?.value;
  const [flashUhid, flashPin] = flash ? flash.split('|') : [];

  const supabase = await createClient();
  const { data: patient } = await supabase
    .from('patients')
    .select('id, uhid, full_name, father_name, gender, dob, mobile_no, email, address, city, state, country, created_at')
    .eq('id', id)
    .maybeSingle();
  if (!patient) notFound();

  const [{ data: appts }, { data: pays }] = await Promise.all([
    supabase.from('appointments')
      .select('id, appointment_date, start_time, serial_no, status, doctor:users!appointments_doctor_id_fkey(full_name)')
      .eq('patient_id', id)
      .order('appointment_date', { ascending: false })
      .limit(200),
    (() => {
      let q = supabase.from('payments').select('id, tran_id, amount, status, payment_method, created_at').eq('patient_id', id).order('created_at', { ascending: false }).limit(500);
      if (/^\d{4}-\d{2}-\d{2}$/.test(sp.dateFrom ?? '')) q = q.gte('created_at', `${sp.dateFrom}T00:00:00+06:00`);
      if (/^\d{4}-\d{2}-\d{2}$/.test(sp.dateTo ?? '')) q = q.lte('created_at', `${sp.dateTo}T23:59:59.999+06:00`);
      return q;
    })(),
  ]);

  const billed = (pays ?? []).reduce((s, p) => s + Number(p.amount || 0), 0);
  const paid = (pays ?? []).filter((p) => p.status === 'completed').reduce((s, p) => s + Number(p.amount || 0), 0);
  const outstanding = (pays ?? []).filter((p) => p.status === 'pending').reduce((s, p) => s + Number(p.amount || 0), 0);
  const money = (n: number) => `৳ ${n.toLocaleString('en-US')}`;
  const age = patient.dob ? Math.floor((Date.now() - Date.parse(patient.dob)) / (365.25 * 86400000)) : null;
  const fields: [string, React.ReactNode][] = [
    ['UHID', patient.uhid], ['Phone', patient.mobile_no], ['Email', patient.email],
    ['Gender', patient.gender], ['Date of birth', patient.dob ? `${patient.dob}${age !== null ? ` (${age} yrs)` : ''}` : null],
    ['Father\'s name', patient.father_name], ['Address', [patient.address, patient.city, patient.state, patient.country].filter(Boolean).join(', ') || null],
    ['Registered', new Date(patient.created_at).toLocaleDateString('en-GB', { timeZone: 'Asia/Dhaka' })],
  ];

  return (
    <AdminPage
      title={patient.full_name ?? 'Patient'}
      subtitle={patient.uhid ?? "No UHID"}
      actions={<div className="d-flex gap-2">
        <a className="btn admin-btn-ghost" href="/admin/patients">Back to patients</a>
        <a className="btn admin-btn-primary" href={`/admin/patients/${patient.id}/edit`}>Edit patient</a>
      </div>}
    >
      {flashPin && flashUhid === patient.uhid && (
        <div className="admin-alert ok">
          Sign-in PIN for {flashUhid}: <strong className="num">{flashPin}</strong>. Shown only now. Give it to the patient securely.
        </div>
      )}
      <PatientViewTracker patientId={patient.id} />
      <div className="admin-stat-grid">
        <StatCard label="Appointments" value={appts?.length ?? 0} icon="bi-calendar-check" tone="blue" hint="All time" />
        <StatCard label="Completed" value={(appts ?? []).filter((a: any) => a.status === 'completed').length} icon="bi-check2-circle" tone="green" />
        <StatCard label="Billed" value={money(billed)} icon="bi-receipt" tone="violet" hint={`${pays?.length ?? 0} payment record(s)`} />
        <StatCard label="Paid" value={money(paid)} icon="bi-cash-coin" tone="green" hint="Completed payments" />
        <StatCard label="Outstanding" value={money(outstanding)} icon="bi-hourglass-split" tone="amber" hint="Pending payments" />
      </div>

      <section className="admin-card admin-card-pad mb-4">
        <div className="admin-card-head">
          <h2>Financial report</h2>
          <AutoFilterForm className="admin-inline-form" active={!!(sp.dateFrom || sp.dateTo)}>
            <input type="date" name="dateFrom" defaultValue={sp.dateFrom ?? ''} className="admin-select admin-select-sm" aria-label="From" />
            <input type="date" name="dateTo" defaultValue={sp.dateTo ?? ''} className="admin-select admin-select-sm" aria-label="To" />
          </AutoFilterForm>
        </div>
        {(pays ?? []).length ? (
          <div className="table-responsive admin-table-wrap mt-3">
            <table className="table align-middle admin-table">
              <thead><tr><th>Date</th><th>Transaction</th><th>Method</th><th className="text-end">Amount</th><th>Status</th></tr></thead>
              <tbody>
                {(pays ?? []).map((p: any) => (
                  <tr key={p.id}>
                    <td className="num">{new Date(p.created_at).toLocaleDateString('en-GB', { timeZone: 'Asia/Dhaka' })}</td>
                    <td className="num">{p.tran_id ?? '—'}</td>
                    <td className="text-capitalize">{p.payment_method ?? '—'}</td>
                    <td className="text-end num">{money(Number(p.amount))}</td>
                    <td><StatusBadge status={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="mt-3"><EmptyState icon="bi-receipt" title="No payments in this period" /></div>}
      </section>

      <div className="row g-4">
        <div className="col-lg-4">
          <section className="admin-card admin-card-pad h-100">
            <h2 className="admin-section-title">Profile</h2>
            <dl className="admin-dl">
              {fields.map(([k, v]) => (
                <div key={k}><dt>{k}</dt><dd>{v || '—'}</dd></div>
              ))}
            </dl>
          </section>
        </div>
        <div className="col-lg-8">
          <DataTableCard>
            <div className="admin-card-head admin-card-pad pb-0"><h2>Appointment history</h2></div>
            {appts && appts.length > 0 ? (
              <table className="table align-middle admin-table mt-3">
                <thead><tr><th>Date</th><th>Time</th><th>Doctor</th><th>Serial</th><th>Status</th></tr></thead>
                <tbody>
                  {appts.map((a: any) => (
                    <tr key={a.id}>
                      <td className="num">{a.appointment_date}</td>
                      <td className="num">{a.start_time ? String(a.start_time).slice(0, 5) : '—'}</td>
                      <td>{a.doctor?.full_name ?? '—'}</td>
                      <td className="num">{a.serial_no ?? '—'}</td>
                      <td><StatusBadge status={a.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <EmptyState icon="bi-calendar-x" title="No appointments yet" />
            )}
          </DataTableCard>
        </div>
      </div>
    </AdminPage>
  );
}
