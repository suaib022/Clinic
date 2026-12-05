import React from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage, TableToolbar, DataTableCard, Pagination, EmptyState, SortLink } from '@/components/admin/ui';
import { parseListParams, ilikeTerm } from '@/lib/admin/listParams';
import { createSpeciality } from './actions';

export default async function AdminSpecialitiesPage(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { role } = await requireRole(['admin', 'doctor', 'compounder']);
  if (role !== 'admin') redirect('/login');

  const sp = await props.searchParams;
  const params = parseListParams(sp, { defaultSort: 'name', defaultDir: 'asc' });
  const basePath = '/admin/specialities';
  const supabase = await createClient();

  let query = supabase.from('specialities').select('id, name', { count: 'exact' });
  if (params.q) query = query.ilike('name', ilikeTerm(params.q));
  const { data: rows, count, error } = await query.order('name', { ascending: params.dir === 'asc' }).range(params.from, params.to);

  // Doctor counts per department (one query for the visible page).
  const ids = (rows ?? []).map((r) => r.id);
  const counts = new Map<string, number>();
  if (ids.length) {
    const { data: links } = await supabaseAdmin.from('doctor_specialities').select('speciality_id').in('speciality_id', ids);
    for (const l of links ?? []) counts.set(l.speciality_id, (counts.get(l.speciality_id) ?? 0) + 1);
  }

  return (
    <AdminPage
      title="Departments"
      subtitle="Specialities that patients book under. Open a department to manage its doctors."
      actions={<form action={createSpeciality} className="admin-inline-form">
        <input name="name" required minLength={2} maxLength={80} placeholder="New department name" className="admin-select" aria-label="New department name" />
        <button className="btn admin-btn-primary" type="submit">Add department</button>
      </form>}
    >
      <TableToolbar params={params} basePath={basePath} placeholder="Search departments" />

      <DataTableCard footer={<Pagination params={params} total={count ?? 0} basePath={basePath} />}>
        <table className="table align-middle admin-table">
          <thead>
            <tr>
              <th><SortLink label="Department" column="name" params={params} basePath={basePath} /></th>
              <th className="text-end">Doctors</th>
              <th className="text-end">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows?.map((s) => (
              <tr key={s.id}>
                <td className="fw-medium">{s.name}</td>
                <td className="text-end num">{counts.get(s.id) ?? 0}</td>
                <td className="text-end"><a className="btn btn-sm admin-btn-ghost" href={`/admin/specialities/${s.id}`}>Manage</a></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows?.length && <EmptyState icon="bi-diagram-3" title={error ? 'Could not load departments' : 'No departments match your search'} />}
      </DataTableCard>
    </AdminPage>
  );
}
