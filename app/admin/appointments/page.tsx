import React from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/requireRole';
import { updateAppointmentStatus } from './actions';
import { APPOINTMENT_STATUSES, getStatusLabel, adminNextStatuses } from '@/lib/appointmentStatus';
import { AdminPage, TableToolbar, DataTableCard, Pagination, EmptyState, SortLink, StatusBadge } from '@/components/admin/ui';
import { parseListParams, ilikeTerm } from '@/lib/admin/listParams';
import { todayDhaka } from '@/lib/format';

export default async function AdminAppointments(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { role } = await requireRole(['admin', 'doctor', 'compounder']);
  if (role !== 'admin') redirect('/login');

  const sp = await props.searchParams;
  const params = parseListParams(sp, { defaultSort: 'date', defaultDir: 'desc' });
  const doctorId = typeof sp.doctor === 'string' && /^[0-9a-f-]{36}$/i.test(sp.doctor) ? sp.doctor : '';
  const basePath = '/admin/appointments';
  const supabase = await createClient();

  const { data: doctorOptions } = await supabase.from('users').select('id, full_name').eq('role', 'doctor').order('full_name').limit(500);

  let query = supabase
    .from('appointments')
    .select(`
      id, serial_no, appointment_date, start_time, end_time, status,
      patient:patients!inner ( full_name, mobile_no, uhid ),
      doctor:users!appointments_doctor_id_fkey ( full_name )
    `, { count: 'exact' });

  if (params.q) {
    const t = ilikeTerm(params.q);
    query = query.or(`full_name.ilike.${t},uhid.ilike.${t},mobile_no.ilike.${t}`, { referencedTable: 'patients' });
  }
  if (params.status) query = query.eq('status', params.status);
  if (doctorId) query = query.eq('doctor_id', doctorId);
  if (params.dateFrom) query = query.gte('appointment_date', params.dateFrom);
  if (params.dateTo) query = query.lte('appointment_date', params.dateTo);

  const ascending = params.dir === 'asc';
  query = params.sort === 'serial'
    ? query.order('serial_no', { ascending }).order('appointment_date', { ascending: false })
    : query.order('appointment_date', { ascending }).order('start_time', { ascending: true });
  const { data: rows, count, error } = await query.range(params.from, params.to);

  const extra = { doctor: doctorId };
  const today = todayDhaka();
  // Keeps filters and page after saving a row.
  const back = new URLSearchParams(Object.entries(sp).filter(([k, v]) => typeof v === 'string' && !['updated', 'error', 'booked', 'rescheduled'].includes(k)) as [string, string][]).toString();

  return (
    <AdminPage
      title="Appointments"
      subtitle="All bookings. Filter by date, doctor and status, then update a booking inline."
      actions={<a className="btn admin-btn-primary" href="/admin/appointments/new">New appointment</a>}
    >
      {sp.booked && <div className="admin-alert ok">Appointment booked. Reference {String(sp.booked)}.</div>}
      {sp.rescheduled && <div className="admin-alert ok">Appointment moved. Reference {String(sp.rescheduled)}.</div>}
      <TableToolbar
        params={params}
        basePath={basePath}
        placeholder="Search by patient name, UHID or phone"
        filters={[
          { name: 'status', label: 'All statuses', value: params.status, options: APPOINTMENT_STATUSES.map((s) => ({ value: s, label: getStatusLabel(s) })) },
          { name: 'doctor', label: 'All doctors', value: doctorId, options: (doctorOptions ?? []).map((d) => ({ value: d.id, label: d.full_name })) },
        ]}
        dateRange
      />

      <DataTableCard footer={<Pagination params={params} total={count ?? 0} basePath={basePath} extra={extra} />}>
        <table className="table align-middle admin-table">
          <thead>
            <tr>
              <th><SortLink label="Date & time" column="date" params={params} basePath={basePath} extra={extra} /></th>
              <th><SortLink label="Serial" column="serial" params={params} basePath={basePath} extra={extra} /></th>
              <th>Patient</th>
              <th>Doctor</th>
              <th>Status</th>
              <th className="text-end">Update</th>
            </tr>
          </thead>
          <tbody>
            {rows?.map((a: any) => (
              <tr key={a.id}>
                <td>
                  <div className="num fw-medium">{a.appointment_date}</div>
                  <div className="small text-muted num">{a.start_time ? String(a.start_time).slice(0, 5) : '—'}{a.end_time ? ` – ${String(a.end_time).slice(0, 5)}` : ''}</div>
                </td>
                <td className="num">{a.serial_no ?? '—'}</td>
                <td>
                  <div className="fw-medium">{a.patient?.full_name ?? '—'}</div>
                  <div className="small text-muted num">{a.patient?.uhid ?? ''} {a.patient?.mobile_no ? `· ${a.patient.mobile_no}` : ''}</div>
                </td>
                <td>{a.doctor?.full_name ?? '—'}</td>
                <td><StatusBadge status={a.status} /></td>
                <td>
                  <div className="d-flex justify-content-end align-items-center gap-2">
                  {['scheduled', 'confirmed', 'pending'].includes(String(a.status)) && (
                    <a className="btn btn-sm admin-btn-ghost admin-row-btn" href={`/admin/appointments/${a.id}/reschedule`}>Reschedule</a>
                  )}
                  {adminNextStatuses(a.status, a.appointment_date === today).length > 0 && (
                    <form action={updateAppointmentStatus} className="admin-inline-form flex-nowrap">
                      <input type="hidden" name="id" value={a.id} />
                      <input type="hidden" name="back" value={back} />
                      {/* key: reset the choice when the row's status changes */}
                      <select key={a.status} name="status" defaultValue="" required className="admin-select admin-select-sm" aria-label="New status">
                        <option value="" disabled>Change to…</option>
                        {adminNextStatuses(a.status, a.appointment_date === today).map((s) => <option key={s} value={s}>{getStatusLabel(s)}</option>)}
                      </select>
                      <button type="submit" className="btn btn-sm admin-btn-primary admin-row-btn">Save</button>
                    </form>
                  )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows?.length && (
          <EmptyState icon="bi-calendar-x" title={error ? 'Could not load appointments' : 'No appointments match these filters'} text={error ? 'Please try again.' : 'Change the date range, doctor or status, or clear the filters.'} />
        )}
      </DataTableCard>
    </AdminPage>
  );
}
