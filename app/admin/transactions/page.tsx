import React from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage, StatCard, TableToolbar, DataTableCard, Pagination, EmptyState, SortLink } from '@/components/admin/ui';
import { parseListParams, ilikeTerm } from '@/lib/admin/listParams';
import TransactionTable, { type Txn } from './TransactionTable';

const SORTS: Record<string, string> = { date: 'created_at', amount: 'amount' };
const money = (n: number) => `৳ ${Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
const COLS = 'id, tran_id, val_id, bank_tran_id, amount, store_amount, currency, status, payment_method, card_type, card_brand, card_issuer, card_no, tran_date, error_reason, gateway_response, appointment_id, patient_id, doctor_id, created_at, updated_at';

export default async function AdminTransactions(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { role } = await requireRole(['admin']);
  if (role !== 'admin') redirect('/login');

  const params = parseListParams(await props.searchParams, { defaultSort: 'date', defaultDir: 'desc' });
  const basePath = '/admin/transactions';
  const supabase = await createClient();

  let query = supabase.from('payments').select(COLS, { count: 'exact' });
  if (params.q) {
    const t = ilikeTerm(params.q);
    query = query.or(`tran_id.ilike.${t},val_id.ilike.${t},bank_tran_id.ilike.${t}`);
  }
  if (params.status) query = query.eq('status', params.status);
  if (params.dateFrom) query = query.gte('created_at', `${params.dateFrom}T00:00:00+06:00`);
  if (params.dateTo) query = query.lte('created_at', `${params.dateTo}T23:59:59.999+06:00`);
  const { data: rows, count, error } = await query.order(SORTS[params.sort] ?? 'created_at', { ascending: params.dir === 'asc' }).range(params.from, params.to);

  let totalsQuery = supabase.from('payments').select('amount, status');
  if (params.dateFrom) totalsQuery = totalsQuery.gte('created_at', `${params.dateFrom}T00:00:00+06:00`);
  if (params.dateTo) totalsQuery = totalsQuery.lte('created_at', `${params.dateTo}T23:59:59.999+06:00`);
  const { data: totals } = await totalsQuery.limit(20000);
  const sum = (s: string) => (totals ?? []).filter((t) => t.status === s).reduce((a, t) => a + Number(t.amount || 0), 0);
  const n = (s: string) => (totals ?? []).filter((t) => t.status === s).length;
  const all = totals?.length ?? 0;

  const ids = (k: 'patient_id' | 'doctor_id' | 'appointment_id') => [...new Set((rows ?? []).map((r) => r[k]).filter(Boolean))] as string[];
  const [pi, di, ai] = [ids('patient_id'), ids('doctor_id'), ids('appointment_id')];
  const [{ data: pats }, { data: docs }, { data: appts }] = await Promise.all([
    pi.length ? supabaseAdmin.from('patients').select('id, full_name, uhid, mobile_no, email').in('id', pi) : Promise.resolve({ data: [] as any[] }),
    di.length ? supabaseAdmin.from('users').select('id, full_name').in('id', di) : Promise.resolve({ data: [] as any[] }),
    ai.length ? supabaseAdmin.from('appointments').select('id, appointment_date, start_time, serial_no, status, payment_status').in('id', ai) : Promise.resolve({ data: [] as any[] }),
  ]);
  const P = new Map((pats ?? []).map((p) => [p.id, p])), D = new Map((docs ?? []).map((d) => [d.id, d.full_name])), A = new Map((appts ?? []).map((a) => [a.id, a]));

  const txns: Txn[] = (rows ?? []).map((r) => {
    const p = P.get(r.patient_id ?? ''), a = A.get(r.appointment_id ?? '');
    const gw = Object.entries((r.gateway_response ?? {}) as Record<string, unknown>)
      .filter(([k, v]) => !k.startsWith('value_') && v !== '' && v !== null && typeof v !== 'object')
      .map(([k, v]) => [k, String(v)] as [string, string]);
    return {
      id: r.id, tranId: r.tran_id, valId: r.val_id, bankTranId: r.bank_tran_id, amount: Number(r.amount), storeAmount: r.store_amount != null ? Number(r.store_amount) : null,
      currency: r.currency ?? 'BDT', status: r.status, method: r.payment_method, cardType: r.card_type, cardBrand: r.card_brand, cardIssuer: r.card_issuer, cardNo: r.card_no,
      tranDate: r.tran_date, error: r.error_reason, createdAt: r.created_at, updatedAt: r.updated_at,
      patient: p ? { name: p.full_name, uhid: p.uhid, mobile: p.mobile_no, email: p.email } : null,
      doctor: D.get(r.doctor_id ?? '') ?? null,
      appointment: a ? { id: a.id, date: a.appointment_date, time: String(a.start_time).slice(0, 5), serial: a.serial_no, status: a.status, paymentStatus: a.payment_status } : null,
      gateway: gw,
    };
  });

  return (
    <AdminPage title="Payment transactions" subtitle="Every gateway transaction. Click a row to see the full details.">
      <div className="admin-stat-grid">
        <StatCard label="Collected" value={money(sum('completed'))} icon="bi-cash-stack" tone="green" hint={`${n('completed')} completed`} />
        <StatCard label="Pending" value={money(sum('pending'))} icon="bi-hourglass-split" tone="amber" hint={`${n('pending')} waiting for the gateway`} />
        <StatCard label="Failed or cancelled" value={all - n('completed') - n('pending')} icon="bi-x-octagon" tone="red" hint="Did not complete" />
        <StatCard label="Transactions" value={all} icon="bi-receipt" tone="blue" hint="In the selected range" />
      </div>
      <TableToolbar params={params} basePath={basePath} placeholder="Search by transaction, validation or bank ID"
        filters={[{ name: 'status', label: 'All statuses', value: params.status, options: [{ value: 'completed', label: 'Completed' }, { value: 'pending', label: 'Pending' }, { value: 'failed', label: 'Failed' }, { value: 'cancelled', label: 'Cancelled' }] }]} dateRange />
      <DataTableCard footer={<Pagination params={params} total={count ?? 0} basePath={basePath} />}>
        <TransactionTable
          txns={txns}
          dateHead={<SortLink label="Date" column="date" params={params} basePath={basePath} />}
          amountHead={<SortLink label="Amount" column="amount" params={params} basePath={basePath} />}
        />
        {!txns.length && <EmptyState icon="bi-receipt" title={error ? 'Could not load transactions' : 'No transactions match these filters'} text="Try another date range or status." />}
      </DataTableCard>
    </AdminPage>
  );
}
