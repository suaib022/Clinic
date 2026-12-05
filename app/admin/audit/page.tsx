import React from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage, TableToolbar, DataTableCard, Pagination, EmptyState, StatusBadge } from '@/components/admin/ui';
import { parseListParams, ilikeTerm } from '@/lib/admin/listParams';

const LOGS = [
  { key: 'queue', label: 'Queue events' },
  { key: 'access', label: 'Record access' },
  { key: 'lookup', label: 'Staff lookups' },
  { key: 'login', label: 'Login attempts' },
];
const fmt = (d: string) => new Date(d).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export default async function AdminAudit(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { role } = await requireRole(['admin']);
  if (role !== 'admin') redirect('/login');

  const sp = await props.searchParams;
  const log = LOGS.some((l) => l.key === sp.log) ? String(sp.log) : 'queue';
  const params = parseListParams(sp, { defaultSort: 'date', defaultDir: 'desc' });
  const basePath = '/admin/audit';
  const supabase = await createClient();
  const from = params.dateFrom ? `${params.dateFrom}T00:00:00+06:00` : null;
  const to = params.dateTo ? `${params.dateTo}T23:59:59.999+06:00` : null;

  type Row = { id: string; when: string; cells: (string | number | null | undefined)[] };
  let rows: Row[] = [];
  let total = 0;
  let headers: string[] = [];
  let error: string | null = null;

  if (log === 'queue') {
    headers = ['When', 'Event', 'From → To', 'Actor role', 'Appointment'];
    let q = supabase.from('queue_events').select('id, occurred_at, event_type, from_status, to_status, actor_role, appointment_id', { count: 'exact' });
    if (from) q = q.gte('occurred_at', from);
    if (to) q = q.lte('occurred_at', to);
    if (params.status) q = q.eq('event_type', params.status);
    const r = await q.order('occurred_at', { ascending: false }).range(params.from, params.to);
    total = r.count ?? 0; error = r.error?.message ?? null;
    rows = (r.data ?? []).map((e) => ({ id: e.id, when: e.occurred_at, cells: [fmt(e.occurred_at), e.event_type, [e.from_status, e.to_status].filter(Boolean).join(' → ') || '—', e.actor_role, e.appointment_id?.slice(0, 8)] }));
  } else if (log === 'access') {
    headers = ['When', 'Action', 'Role', 'Accessed by', 'Patient ID'];
    let q = supabase.from('medical_records_access_log').select('id, created_at, action, role, accessed_by, patient_id', { count: 'exact' });
    if (from) q = q.gte('created_at', from);
    if (to) q = q.lte('created_at', to);
    const r = await q.order('created_at', { ascending: false }).range(params.from, params.to);
    total = r.count ?? 0; error = r.error?.message ?? null;
    const ids = [...new Set((r.data ?? []).map((x) => x.accessed_by).filter(Boolean))] as string[];
    const { data: us } = ids.length ? await supabaseAdmin.from('users').select('id, full_name').in('id', ids) : { data: [] as any[] };
    const nm = new Map((us ?? []).map((u) => [u.id, u.full_name]));
    rows = (r.data ?? []).map((e) => ({ id: e.id, when: e.created_at, cells: [fmt(e.created_at), e.action, e.role, nm.get(e.accessed_by ?? '') ?? '—', e.patient_id?.slice(0, 8)] }));
  } else if (log === 'lookup') {
    headers = ['When', 'Results', 'Query hash', 'Compounder ID'];
    let q = supabase.from('staff_lookup_log').select('id, lookup_time, result_count, query_hash, compounder_id', { count: 'exact' });
    if (from) q = q.gte('lookup_time', from);
    if (to) q = q.lte('lookup_time', to);
    const r = await q.order('lookup_time', { ascending: false }).range(params.from, params.to);
    total = r.count ?? 0; error = r.error?.message ?? null;
    rows = (r.data ?? []).map((e) => ({ id: e.id, when: e.lookup_time, cells: [fmt(e.lookup_time), e.result_count, e.query_hash?.slice(0, 12), e.compounder_id?.slice(0, 8)] }));
  } else {
    headers = ['When', 'Identifier', 'IP address'];
    let q = supabase.from('login_attempts').select('id, created_at, identifier, ip_address', { count: 'exact' });
    if (from) q = q.gte('created_at', from);
    if (to) q = q.lte('created_at', to);
    if (params.q) q = q.ilike('identifier', ilikeTerm(params.q));
    const r = await q.order('created_at', { ascending: false }).range(params.from, params.to);
    total = r.count ?? 0; error = r.error?.message ?? null;
    rows = (r.data ?? []).map((e) => ({ id: e.id, when: e.created_at, cells: [fmt(e.created_at), e.identifier, e.ip_address] }));
  }

  const tabHref = (key: string) => `${basePath}?log=${key}&pageSize=${params.pageSize}`;

  return (
    <AdminPage title="Audit logs" subtitle="Read-only records of queue activity, record access, staff lookups and sign-in attempts.">
      <nav className="admin-tabs" aria-label="Log type">
        {LOGS.map((l) => (
          <a key={l.key} href={tabHref(l.key)} className={`admin-tab ${log === l.key ? 'active' : ''}`} aria-current={log === l.key ? 'page' : undefined}>{l.label}</a>
        ))}
      </nav>

      <TableToolbar
        params={params}
        basePath={basePath}
        placeholder={log === 'login' ? 'Search by identifier' : 'Search is available on login attempts'}
        dateRange
        extra={{ log }}
      />

      <DataTableCard footer={<Pagination params={{ ...params, status: '' }} total={total} basePath={basePath} extra={{ log }} />}>
        <table className="table align-middle admin-table">
          <thead><tr>{headers.map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                {r.cells.map((c, i) => <td key={i} className="num">{i === 1 && log === 'queue' ? <StatusBadge status={String(c)} /> : (c ?? '—')}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <EmptyState icon="bi-journal-text" title={error ? 'Could not load this log' : 'No entries in this range'} text={error ?? undefined} />}
      </DataTableCard>
    </AdminPage>
  );
}
