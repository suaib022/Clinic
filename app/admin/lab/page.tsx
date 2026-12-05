import React from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage, StatCard, TableToolbar, DataTableCard, Pagination, EmptyState, SortLink, StatusBadge } from '@/components/admin/ui';
import { parseListParams, ilikeTerm } from '@/lib/admin/listParams';
import { todayDhaka } from '@/lib/format';

const LAB_STATUSES = ['ordered', 'collected', 'processing', 'report_ready', 'cancelled'];

export default async function AdminLabMonitor(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { role } = await requireRole(['admin']);
  if (role !== 'admin') redirect('/login');

  const sp = await props.searchParams;
  const params = parseListParams(sp, { defaultSort: 'date', defaultDir: 'desc' });
  const basePath = '/admin/lab';
  const supabase = await createClient();
  const today = todayDhaka();

  // Orders (server-side search, status and date filters, pagination).
  let query = supabase
    .from('lab_orders')
    .select('id, order_date, status, test_type_id, patient_id, ordering_doctor_id, external_prescriber, collected_at, report_ready_at', { count: 'exact' });
  if (params.status) query = query.eq('status', params.status);
  if (params.dateFrom) query = query.gte('order_date', params.dateFrom);
  if (params.dateTo) query = query.lte('order_date', params.dateTo);
  if (params.q) {
    // Match patients first, then restrict the orders to them.
    const t = ilikeTerm(params.q);
    const { data: hits } = await supabaseAdmin.from('patients').select('id').or(`full_name.ilike.${t},uhid.ilike.${t},mobile_no.ilike.${t}`).limit(500);
    const ids = (hits ?? []).map((h) => h.id);
    query = ids.length ? query.in('patient_id', ids) : query.eq('id', '00000000-0000-0000-0000-000000000000');
  }
  const { data: orders, count, error } = await query
    .order('order_date', { ascending: params.dir === 'asc' })
    .range(params.from, params.to);

  // Status totals across all orders.
  const { data: statusRows } = await supabase.from('lab_orders').select('status').limit(20000);
  const byStatus = new Map<string, number>();
  for (const s of statusRows ?? []) byStatus.set(s.status, (byStatus.get(s.status) ?? 0) + 1);
  const statusFilterOptions = [...new Set([...LAB_STATUSES, ...byStatus.keys()])].map((s) => ({ value: s, label: s.replace(/_/g, ' ') }));

  // Resolve names separately (no foreign keys on these lookups).
  const pIds = [...new Set((orders ?? []).map((o) => o.patient_id))];
  const tIds = [...new Set((orders ?? []).map((o) => o.test_type_id))];
  const [{ data: pats }, { data: tests }] = await Promise.all([
    pIds.length ? supabaseAdmin.from('patients').select('id, full_name, uhid').in('id', pIds) : Promise.resolve({ data: [] as any[] }),
    tIds.length ? supabaseAdmin.from('lab_test_types').select('id, name').in('id', tIds) : Promise.resolve({ data: [] as any[] }),
  ]);
  const pm = new Map((pats ?? []).map((p) => [p.id, p]));
  const tm = new Map((tests ?? []).map((t) => [t.id, t.name]));

  // Today's lab lines and who opened them.
  const { data: sessions } = await supabase.from('lab_line_sessions').select('id, line_id, status, opened_by, opened_at').eq('session_date', today);
  const { data: lines } = await supabase.from('lab_lines').select('id, name');
  const lineName = new Map((lines ?? []).map((l) => [l.id, l.name]));
  const staffIds = [...new Set((sessions ?? []).map((s) => s.opened_by).filter(Boolean))] as string[];
  const { data: staff } = staffIds.length ? await supabaseAdmin.from('users').select('id, full_name').in('id', staffIds) : { data: [] as any[] };
  const staffName = new Map((staff ?? []).map((s) => [s.id, s.full_name]));
  const { data: waiting } = await supabase.from('lab_queue_items').select('line_id').eq('queue_date', today).in('status', ['queued', 'waiting']);
  const waitingByLine = new Map<string, number>();
  for (const w of waiting ?? []) waitingByLine.set(w.line_id, (waitingByLine.get(w.line_id) ?? 0) + 1);

  return (
    <AdminPage title="Laboratory monitor" subtitle="Test orders, processing status and today's lab lines.">
      <div className="admin-stat-grid">
        <StatCard label="Orders" value={statusRows?.length ?? 0} icon="bi-flask" tone="blue" hint="All time" />
        <StatCard label="Processing" value={(byStatus.get('processing') ?? 0) + (byStatus.get('collected') ?? 0)} icon="bi-arrow-repeat" tone="amber" hint="Collected or in progress" />
        <StatCard label="Reports ready" value={byStatus.get('report_ready') ?? 0} icon="bi-file-earmark-check" tone="green" />
        <StatCard label="Open lab lines today" value={(sessions ?? []).filter((s) => s.status === 'open').length} icon="bi-diagram-2" tone="violet" hint={today} />
      </div>

      <section className="admin-card admin-card-pad mb-4">
        <div className="admin-card-head"><h2>Today's lab lines</h2><span className="admin-muted">Who opened each line and how many are waiting</span></div>
        {(sessions ?? []).length ? (
          <table className="table align-middle admin-table">
            <thead><tr><th>Line</th><th>Session</th><th>Opened by</th><th className="text-end">Waiting</th></tr></thead>
            <tbody>
              {(sessions ?? []).map((s) => (
                <tr key={s.id}>
                  <td className="fw-medium">{lineName.get(s.line_id) ?? '—'}</td>
                  <td><StatusBadge status={s.status} /></td>
                  <td>{staffName.get(s.opened_by ?? '') ?? '—'}</td>
                  <td className="text-end num">{waitingByLine.get(s.line_id) ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <EmptyState icon="bi-diagram-2" title="No lab line open today" text="Lab staff open a line from the lab dashboard." />}
      </section>

      <TableToolbar
        params={params}
        basePath={basePath}
        placeholder="Search by patient name, UHID or phone"
        filters={[{ name: 'status', label: 'All statuses', value: params.status, options: statusFilterOptions }]}
        dateRange
      />

      <DataTableCard footer={<Pagination params={params} total={count ?? 0} basePath={basePath} />}>
        <table className="table align-middle admin-table">
          <thead>
            <tr>
              <th><SortLink label="Ordered" column="date" params={params} basePath={basePath} /></th>
              <th>Patient</th>
              <th>Test</th>
              <th>Ordered by</th>
              <th>Status</th>
              <th>Report ready</th>
            </tr>
          </thead>
          <tbody>
            {(orders ?? []).map((o) => {
              const p = pm.get(o.patient_id);
              return (
                <tr key={o.id}>
                  <td className="num">{o.order_date}</td>
                  <td>{p ? <><div className="fw-medium">{p.full_name}</div><div className="small text-muted num">{p.uhid}</div></> : '—'}</td>
                  <td>{tm.get(o.test_type_id) ?? '—'}</td>
                  <td>{o.external_prescriber ? `External: ${o.external_prescriber}` : (o.ordering_doctor_id ? 'Doctor' : '—')}</td>
                  <td><StatusBadge status={o.status} /></td>
                  <td className="num">{o.report_ready_at ? new Date(o.report_ready_at).toLocaleDateString('en-GB', { timeZone: 'Asia/Dhaka' }) : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!orders?.length && <EmptyState icon="bi-flask" title={error ? 'Could not load lab orders' : 'No lab orders match these filters'} />}
      </DataTableCard>
    </AdminPage>
  );
}
