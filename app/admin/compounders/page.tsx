import React from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage, TableToolbar, DataTableCard, Pagination, EmptyState, SortLink } from '@/components/admin/ui';
import { parseListParams, ilikeTerm } from '@/lib/admin/listParams';

const SORTS: Record<string, string> = { name: 'full_name', email: 'email' };

export default async function AdminCompounders(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { role } = await requireRole(['admin']);
  if (role !== 'admin') redirect('/login');

  const sp = await props.searchParams;
  const params = parseListParams(sp, { defaultSort: 'name', defaultDir: 'asc' });
  const basePath = '/admin/compounders';
  const supabase = await createClient();

  let query = supabase
    .from('compounders')
    .select(`
      id,
      users!compounders_id_fkey!inner ( id, full_name, email, phone ),
      doctor:users!compounders_assigned_doctor_id_fkey ( id, full_name )
    `, { count: 'exact' });

  if (params.q) {
    const t = ilikeTerm(params.q);
    query = query.or(`full_name.ilike.${t},email.ilike.${t}`, { referencedTable: 'users' });
  }
  query = query.order(SORTS[params.sort] ?? 'full_name', { ascending: params.dir === 'asc', referencedTable: 'users' })
    .range(params.from, params.to);
  const { data: rows, count, error } = await query;

  return (
    <AdminPage title="Compounders" subtitle="Staff accounts and the doctors they support.">
      <TableToolbar params={params} basePath={basePath} placeholder="Search compounders by name or email" />

      <DataTableCard footer={<Pagination params={params} total={count ?? 0} basePath={basePath} />}>
        <table className="table align-middle admin-table">
          <thead>
            <tr>
              <th><SortLink label="Compounder" column="name" params={params} basePath={basePath} /></th>
              <th><SortLink label="Email" column="email" params={params} basePath={basePath} /></th>
              <th>Phone</th>
              <th>Assigned doctor</th>
              <th className="text-end">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows?.map((c: any) => {
              const u = Array.isArray(c.users) ? c.users[0] : c.users;
              return (
                <tr key={c.id}>
                  <td className="fw-medium">{u?.full_name ?? '—'}</td>
                  <td>{u?.email ?? '—'}</td>
                  <td className="num">{u?.phone ?? '—'}</td>
                  <td>{c.doctor?.full_name ?? <span className="text-muted">Unassigned</span>}</td>
                  <td className="text-end"><a className="btn btn-sm admin-btn-ghost" href={`/admin/compounders/${c.id}`}>Manage</a></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!rows?.length && (
          <EmptyState icon="bi-person-workspace" title={error ? 'Could not load compounders' : 'No compounders match your search'} />
        )}
      </DataTableCard>
    </AdminPage>
  );
}
