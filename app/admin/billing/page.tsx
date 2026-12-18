import React from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage, StatCard, TableToolbar, DataTableCard, Pagination, EmptyState, StatusBadge, SortLink } from '@/components/admin/ui';
import { parseListParams, ilikeTerm } from '@/lib/admin/listParams';

const SORTS: Record<string, string> = { date: 'created_at', amount: 'amount' };
const money = (n: number) => `৳ ${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

export default async function AdminBilling(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { role } = await requireRole(['admin']);
  if (role !== 'admin') redirect('/login');

  const sp = await props.searchParams;
  const params = parseListParams(sp, { defaultSort: 'date', defaultDir: 'desc' });
  const basePath = '/admin/billing';
  const supabase = await createClient();

  let query = supabase
    .from('payments')
    .select('id, tran_id, val_id, amount, status, payment_method, card_brand, appointment_id, patient_id, doctor_id, created_at', { count: 'exact' });
  if (params.q) {
    const t = ilikeTerm(params.q);
    query = query.or(`tran_id.ilike.${t},val_id.ilike.${t},bank_tran_id.ilike.${t}`);
  }
  if (params.status) query = query.eq('status', params.status);
  if (params.dateFrom) query = query.gte('created_at', `${params.dateFrom}T00:00:00+06:00`);
  if (params.dateTo) query = query.lte('created_at', `${params.dateTo}T23:59:59.999+06:00`);
  const { data: rows, count, error } = await query
    .order(SORTS[params.sort] ?? 'created_at', { ascending: params.dir === 'asc' })
    .range(params.from, params.to);

  // Totals across all matching payments (not only this page).
  let totalsQuery = supabase.from('payments').select('amount, status');
  if (params.dateFrom) totalsQuery = totalsQuery.gte('created_at', `${params.dateFrom}T00:00:00+06:00`);
  if (params.dateTo) totalsQuery = totalsQuery.lte('created_at', `${params.dateTo}T23:59:59.999+06:00`);
  const { data: totals } = await totalsQuery.limit(20000);
  const paid = (totals ?? []).filter((t) => t.status === 'completed').reduce((s, t) => s + Number(t.amount || 0), 0);
  const pending = (totals ?? []).filter((t) => t.status === 'pending').reduce((s, t) => s + Number(t.amount || 0), 0);

  // Resolve names separately (payments has no foreign keys).
  const patientIds = [...new Set((rows ?? []).map((r) => r.patient_id).filter(Boolean))] as string[];
  const doctorIds = [...new Set((rows ?? []).map((r) => r.doctor_id).filter(Boolean))] as string[];
  const [{ data: pats }, { data: docs }] = await Promise.all([
    patientIds.length ? supabaseAdmin.from('patients').select('id, full_name, uhid').in('id', patientIds) : Promise.resolve({ data: [] }),
    doctorIds.length ? supabaseAdmin.from('users').select('id, full_name').in('id', doctorIds) : Promise.resolve({ data: [] }),
  ]);
  const patName = new Map((pats ?? []).map((p) => [p.id, p]));
  const docName = new Map((docs ?? []).map((d) => [d.id, d.full_name]));

  return (
    <AdminPage title="Billing & payments" subtitle="Booking payments. Inpatient bed charges appear under Discharges & bills." actions={<a className="btn admin-btn-ghost" href="/admin/wards/discharges">Discharges & bills</a>}>
      <div className="admin-stat-grid">
        <StatCard label="Collected" value={money(paid)} icon="bi-cash-stack" tone="green" hint="Completed payments in range" />
        <StatCard label="Pending" value={money(pending)} icon="bi-hourglass-split" tone="amber" hint="Not yet confirmed" />
        <StatCard label="Payments" value={totals?.length ?? 0} icon="bi-receipt" tone="blue" hint="In the selected range" />
      </div>

      <TableToolbar
        params={params}
        basePath={basePath}
        placeholder="Search by transaction or validation ID"
        filters={[{ name: 'status', label: 'All statuses', value: params.status, options: [{ value: 'completed', label: 'Completed' }, { value: 'pending', label: 'Pending' }] }]}
        dateRange
      />

      <DataTableCard footer={<Pagination params={params} total={count ?? 0} basePath={basePath} />}>
        <table className="table align-middle admin-table">
          <thead>
            <tr>
              <th><SortLink label="Date" column="date" params={params} basePath={basePath} /></th>
              <th>Transaction</th>
              <th>Patient</th>
              <th>Doctor</th>
              <th>Method</th>
              <th className="text-end"><SortLink label="Amount" column="amount" params={params} basePath={basePath} /></th>
              <th>Status</th>
              <th>Slips</th>
            </tr>
          </thead>
          <tbody>
            {rows?.map((r) => {
              const p = patName.get(r.patient_id ?? '');
              return (
                <tr key={r.id}>
                  <td className="num">{new Date(r.created_at).toLocaleDateString('en-GB', { timeZone: 'Asia/Dhaka', day: '2-digit', month: 'short', year: 'numeric' })}</td>
                  <td className="num">{r.tran_id ?? r.val_id ?? '—'}</td>
                  <td>{p ? <><div className="fw-medium">{p.full_name}</div><div className="small text-muted num">{p.uhid}</div></> : '—'}</td>
                  <td>{docName.get(r.doctor_id ?? '') ?? '—'}</td>
                  <td className="text-capitalize">{[r.payment_method, r.card_brand].filter(Boolean).join(' · ') || '—'}</td>
                  <td className="text-end num fw-medium">{money(Number(r.amount))}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td className="text-nowrap small">
                    {r.appointment_id && <a href={`/appointment/slips/booking?appointment_id=${r.appointment_id}`} target="_blank" rel="noopener noreferrer">Booking</a>}
                    {r.appointment_id && r.status === 'completed' && <a className="ms-2" href={`/appointment/slips/payment?appointment_id=${r.appointment_id}`} target="_blank" rel="noopener noreferrer">Receipt</a>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!rows?.length && (
          <EmptyState icon="bi-receipt" title={error ? 'Could not load payments' : 'No payments match these filters'} text="Try another date range or status." />
        )}
      </DataTableCard>
    </AdminPage>
  );
}
