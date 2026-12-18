import React from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage, StatCard, StatusBadge, EmptyState } from '@/components/admin/ui';
import { BarChart, ProgressBar } from '@/components/admin/charts';
import { todayDhaka } from '@/lib/format';
import { RANGES, resolveRange, dhakaDayStart, dhakaDayEnd } from '@/lib/admin/dateRange';
import AutoFilterForm from '@/components/AutoFilterForm';
import { supabaseAdmin } from '@/lib/supabase/admin';
export default async function AdminDashboard(props: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { role } = await requireRole(['admin', 'doctor', 'compounder']);
  if (role !== 'admin') redirect('/login');

  const sp = await props.searchParams;
  const range = resolveRange(sp.range || '7d', sp.dateFrom || '', sp.dateTo || '');
  const today = todayDhaka();
  const supabase = await createClient();

  const [pendingPay, pendingLeaves, leaveCount, recentPatients] = await Promise.all([
    supabase.from('payments').select('amount').eq('status', 'pending').limit(5000),
    supabase.from('doctor_leave_requests').select('id, type, start_date, end_date, status, doctor:users!doctor_id(full_name)').eq('status', 'pending').order('created_at', { ascending: false }).limit(5),
    supabase.from('doctor_leave_requests').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('patients').select('id, full_name, uhid, created_at').order('created_at', { ascending: false }).limit(5),
  ]);
  const [bedRows, admittedCount, erRows] = await Promise.all([
    supabaseAdmin.from('beds').select('status').limit(20000),
    supabaseAdmin.from('admissions').select('*', { count: 'exact', head: true }).eq('status', 'admitted'),
    supabaseAdmin.from('emergency_cases').select('triage').in('status', ['waiting', 'in_treatment', 'observation']).limit(5000),
  ]);
  const bedList = bedRows.data ?? [];
  const bedCount = (st: string) => bedList.filter((b) => b.status === st).length;
  const ipd = {
    total: bedList.length, available: bedCount('available'), occupied: bedCount('occupied'), cleaning: bedCount('cleaning'),
    admitted: admittedCount.count ?? 0, er: erRows.data?.length ?? 0, erRed: (erRows.data ?? []).filter((e) => e.triage === 'red').length,
    occupancy: bedList.length ? Math.round((bedCount('occupied') / bedList.length) * 100) : 0,
  };
  const pendingAmount = (pendingPay.data ?? []).reduce((sum, p) => sum + Number(p.amount || 0), 0);

  const [doctors, patients, compounders, todayAppts, patientRows, apptRows] = await Promise.all([
    supabase.from('doctors').select('*', { count: 'exact', head: true }),
    supabase.from('patients').select('*', { count: 'exact', head: true }),
    supabase.from('compounders').select('*', { count: 'exact', head: true }),
    supabase.from('appointments').select('*', { count: 'exact', head: true }).eq('appointment_date', today),
    supabase.from('patients').select('created_at').gte('created_at', dhakaDayStart(range.start)).lte('created_at', dhakaDayEnd(range.end)).limit(20000),
    supabase.from('appointments')
      .select('appointment_date, status, doctor_id, doctor:users!appointments_doctor_id_fkey(full_name)')
      .gte('appointment_date', range.start).lte('appointment_date', range.end).limit(20000),
  ]);

  // Build per-day buckets for the selected range (Dhaka dates).
  const days: string[] = [];
  for (let i = 0; i < range.days; i++) {
    const t = new Date(`${range.start}T00:00:00Z`);
    t.setUTCDate(t.getUTCDate() + i);
    days.push(t.toISOString().slice(0, 10));
  }
  const regByDay = new Map<string, number>(days.map((d) => [d, 0]));
  for (const p of patientRows.data ?? []) {
    const d = new Date(p.created_at as string).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
    if (regByDay.has(d)) regByDay.set(d, (regByDay.get(d) ?? 0) + 1);
  }
  const apptByDay = new Map<string, number>(days.map((d) => [d, 0]));
  type Doc = { name: string; total: number; completed: number; cancelled: number };
  const perDoctor = new Map<string, Doc>();
  for (const a of (apptRows.data ?? []) as any[]) {
    if (apptByDay.has(a.appointment_date)) apptByDay.set(a.appointment_date, (apptByDay.get(a.appointment_date) ?? 0) + 1);
    const key = a.doctor_id ?? 'unknown';
    const row = perDoctor.get(key) ?? { name: a.doctor?.full_name ?? 'Unassigned', total: 0, completed: 0, cancelled: 0 };
    row.total += 1;
    if (a.status === 'completed') row.completed += 1;
    if (a.status === 'cancelled') row.cancelled += 1;
    perDoctor.set(key, row);
  }
  const toSeries = (m: Map<string, number>) => days.map((d) => ({ label: d, value: m.get(d) ?? 0 }));
  const topDoctors = [...perDoctor.values()].sort((a, b) => b.total - a.total).slice(0, 8);
  const maxDoc = Math.max(1, ...topDoctors.map((d) => d.total));
  const totalDoctors = doctors.count ?? 0;

  return (
    <AdminPage
      title="Dashboard"
      subtitle="Live hospital overview from your database."
      actions={<>
        <a className="btn admin-btn-ghost" href="/admin/patients">View patients</a>
        <a className="btn admin-btn-primary" href="/admin/appointments">Appointments</a>
      </>}
    >
      {/* Summary */}
      <div className="admin-stat-grid">
        <StatCard label="Registered patients" value={patients.count ?? 0} icon="bi-people" tone="blue" hint="All time" />
        <StatCard label="Doctors" value={totalDoctors} icon="bi-person-badge" tone="violet" hint="Active records" />
        <StatCard label="Compounders" value={compounders.count ?? 0} icon="bi-person-workspace" tone="green" hint="Staff accounts" />
        <StatCard label="Today's appointments" value={todayAppts.count ?? 0} icon="bi-calendar-check" tone="amber" hint={today} />
      </div>

      {/* Inpatient and emergency (live) */}
      <div className="admin-stat-grid">
        <a href="/admin/wards" className="admin-stat-link"><StatCard label="Currently admitted" value={ipd.admitted} icon="bi-hospital" tone="violet" hint={`${ipd.occupancy}% bed occupancy`} /></a>
        <a href="/admin/wards" className="admin-stat-link"><StatCard label="Available beds" value={ipd.available} icon="bi-door-open" tone="green" hint={`of ${ipd.total} beds`} /></a>
        <a href="/admin/wards" className="admin-stat-link"><StatCard label="Occupied beds" value={ipd.occupied} icon="bi-door-closed" tone="blue" hint={`${ipd.cleaning} being cleaned`} /></a>
        <a href="/admin/emergency" className="admin-stat-link"><StatCard label="Active emergencies" value={ipd.er} icon="bi-heart-pulse" tone="red" hint={ipd.erRed ? `${ipd.erRed} red triage` : 'No red triage'} /></a>
      </div>

      {/* Date range */}
      <AutoFilterForm className="admin-toolbar filter-bar mb-3" action="/admin/dashboard" active={range.key !== '7d'}>
        <select name="range" defaultValue={range.key} data-empty="7d" className="admin-select" aria-label="Date range">
          {RANGES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
        <input type="date" name="dateFrom" defaultValue={range.key === 'custom' ? range.start : ''} className="admin-select" aria-label="From" />
        <input type="date" name="dateTo" defaultValue={range.key === 'custom' ? range.end : ''} className="admin-select" aria-label="To" />
      </AutoFilterForm>

      {/* Quick actions */}
      <div className="admin-quick">
        {[
          { href: '/admin/appointments/new', label: 'Book appointment', icon: 'bi-calendar-plus' },
          { href: '/admin/patients', label: 'Find patient', icon: 'bi-person-plus' },
          { href: '/admin/doctors', label: 'Doctors', icon: 'bi-person-badge' },
          { href: '/admin/reports', label: 'View reports', icon: 'bi-bar-chart' },
          { href: '/admin/billing', label: 'Billing', icon: 'bi-receipt' },
        ].map((a) => (
          <a key={a.href} href={a.href} className="admin-quick-item"><i className={`bi ${a.icon}`} aria-hidden="true" /><span>{a.label}</span></a>
        ))}
      </div>

      {/* Money and approvals waiting for action */}
      <div className="row g-4 mb-4">
        <div className="col-lg-6">
          <section className="admin-card admin-card-pad h-100">
            <div className="admin-card-head"><h2>Pending payments</h2><a href="/admin/billing?status=pending" className="btn btn-sm admin-btn-ghost">View</a></div>
            <div className="admin-stat-value" style={{ fontSize: 28 }}>৳ {pendingAmount.toLocaleString('en-US')}</div>
            <p className="admin-hint mb-0">{(pendingPay.data ?? []).length} payment(s) not yet confirmed</p>
          </section>
        </div>
        <div className="col-lg-6">
          <section className="admin-card admin-card-pad h-100">
            <div className="admin-card-head"><h2>Pending leave requests</h2><a href="/admin/schedule" className="btn btn-sm admin-btn-ghost">Review</a></div>
            <div className="admin-stat-value" style={{ fontSize: 28 }}>{leaveCount.count ?? 0}</div>
            {(pendingLeaves.data ?? []).length ? (
              <ul className="admin-list mt-3">
                {(pendingLeaves.data ?? []).map((l: any) => (
                  <li key={l.id}><span className="fw-medium">{l.doctor?.full_name ?? 'Doctor'}</span><span className="num small text-muted">{l.start_date} → {l.end_date}</span><span className="text-capitalize small text-muted">{l.type ?? ''}</span></li>
                ))}
              </ul>
            ) : <p className="admin-hint mb-0">No leave requests waiting.</p>}
          </section>
        </div>
      </div>

      <div className="row g-4 mb-4">
        <div className="col-lg-6">
          <section className="admin-card admin-card-pad h-100">
            <div className="admin-card-head">
              <h2>Patient registrations</h2>
              <span className="admin-muted">{range.start} → {range.end}</span>
            </div>
            <BarChart data={toSeries(regByDay)} color="#0B9F8A" emptyText="No registrations in this period" />
          </section>
        </div>
        <div className="col-lg-6">
          <section className="admin-card admin-card-pad h-100">
            <div className="admin-card-head">
              <h2>Appointment trend</h2>
              <span className="admin-muted">{range.start} → {range.end}</span>
            </div>
            <BarChart data={toSeries(apptByDay)} color="#F2735B" emptyText="No appointments in this period" />
          </section>
        </div>
      </div>

      <section className="admin-card admin-card-pad mb-4">
        <div className="admin-card-head">
          <h2>Doctor performance</h2>
          <span className="admin-muted">Top {topDoctors.length} by appointments</span>
        </div>
        {topDoctors.length === 0 ? (
          <EmptyState icon="bi-bar-chart" title="No appointments in this period" />
        ) : (
          <div className="admin-doc-perf">
            {topDoctors.map((d) => (
              <div key={d.name} className="admin-doc-perf-row">
                <div className="admin-doc-perf-name">{d.name}</div>
                <ProgressBar value={d.total} max={maxDoc} />
                <div className="admin-doc-perf-num"><strong>{d.total}</strong> total · {d.completed} done · {d.cancelled} cancelled</div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="admin-card">
        <div className="admin-card-head admin-card-pad pb-0">
          <h2>Recent appointments</h2>
          <a href="/admin/appointments" className="btn btn-sm admin-btn-ghost">View all</a>
        </div>
        <RecentAppointments />
      </section>

      <section className="admin-card mt-4">
        <div className="admin-card-head admin-card-pad pb-0"><h2>Recent registrations</h2><a href="/admin/patients" className="btn btn-sm admin-btn-ghost">View all</a></div>
        {(recentPatients.data ?? []).length ? (
          <div className="table-responsive admin-table-wrap mt-3">
            <table className="table align-middle admin-table">
              <thead><tr><th>Patient</th><th>UHID</th><th>Registered</th></tr></thead>
              <tbody>
                {(recentPatients.data ?? []).map((p) => (
                  <tr key={p.id}><td className="fw-medium"><a href={`/admin/patients/${p.id}`}>{p.full_name}</a></td><td className="num">{p.uhid ?? '—'}</td><td className="num">{new Date(p.created_at as string).toLocaleDateString('en-GB', { timeZone: 'Asia/Dhaka' })}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="p-3"><EmptyState title="No patients yet" /></div>}
      </section>
    </AdminPage>
  );
}

async function RecentAppointments() {
  const supabase = await createClient();
  const { data } = await supabase
    .from('appointments')
    .select('id, appointment_date, start_time, serial_no, status, patient:patients(full_name), doctor:users!appointments_doctor_id_fkey(full_name)')
    .order('created_at', { ascending: false })
    .limit(6);
  if (!data?.length) return <div className="p-4"><EmptyState title="No appointments yet" /></div>;
  return (
    <div className="table-responsive admin-table-wrap">
      <table className="table align-middle admin-table">
        <thead><tr><th>Date</th><th>Patient</th><th>Doctor</th><th>Serial</th><th>Status</th></tr></thead>
        <tbody>
          {data.map((a: any) => (
            <tr key={a.id}>
              <td className="num">{a.appointment_date}{a.start_time ? ` · ${String(a.start_time).slice(0, 5)}` : ''}</td>
              <td className="fw-medium">{a.patient?.full_name ?? '—'}</td>
              <td>{a.doctor?.full_name ?? '—'}</td>
              <td className="num">{a.serial_no ?? '—'}</td>
              <td><StatusBadge status={a.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
