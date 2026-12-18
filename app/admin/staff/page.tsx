import React from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage, TableToolbar, Pagination, EmptyState, SortLink, PersonGrid, PersonCard } from '@/components/admin/ui';
import { parseListParams, ilikeTerm } from '@/lib/admin/listParams';
import { STAFF_ROLES, STAFF_LABEL, isStaffRole } from '@/lib/admin/staff';

const ROLE_TONE: Record<string, string> = { doctor: 'blue', compounder: 'violet', technician: 'green', lab_staff: 'green' };

export default async function AdminStaff(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { role } = await requireRole(['admin']);
  if (role !== 'admin') redirect('/login');
  const sp = await props.searchParams;
  const params = parseListParams(sp, { defaultSort: 'name', defaultDir: 'asc' });
  const roleFilter = typeof sp.status === 'string' && isStaffRole(sp.status) ? sp.status : '';
  const basePath = '/admin/staff';
  const supabase = await createClient();

  let query = supabase.from('users').select('id, full_name, email, phone, role, avatar_url, created_at', { count: 'exact' })
    .in('role', STAFF_ROLES as unknown as string[]);
  if (roleFilter) query = query.eq('role', roleFilter);
  if (params.q) { const t = ilikeTerm(params.q); query = query.or(`full_name.ilike.${t},email.ilike.${t}`); }
  const { data: rows, count, error } = await query.order('full_name', { ascending: params.dir === 'asc' }).range(params.from, params.to);

  return (
    <AdminPage title="Staff accounts" subtitle="Doctors, compounders and lab staff. Create accounts, reset passwords and manage roles."
      actions={<a className="btn admin-btn-primary" href="/admin/staff/new">Add staff</a>}>
      {sp.removed && <div className="admin-alert ok">Account removed.</div>}
      <TableToolbar params={params} basePath={basePath} placeholder="Search by name or email"
        filters={[{ name: 'status', label: 'All staff', value: roleFilter, options: STAFF_ROLES.map((r) => ({ value: r, label: STAFF_LABEL[r] })) }]} />
      <div className="admin-sortbar">
        <span>Sort by</span>
        <SortLink label="Name" column="name" params={params} basePath={basePath} />
      </div>

      {rows?.length ? (
        <PersonGrid>
          {rows.map((u) => (
            <PersonCard
              key={u.id}
              name={u.full_name ?? 'Unnamed staff'}
              avatarUrl={u.avatar_url}
              subtitle={u.email}
              tag={STAFF_LABEL[u.role as keyof typeof STAFF_LABEL] ?? u.role}
              tagTone={ROLE_TONE[u.role] ?? 'gray'}
              lines={[{ icon: 'bi-telephone', text: u.phone }]}
              href={`/admin/staff/${u.id}`}
            />
          ))}
        </PersonGrid>
      ) : (
        <EmptyState icon="bi-people" title={error ? 'Could not load staff' : 'No staff match these filters'} />
      )}

      <div className="admin-card"><Pagination params={params} total={count ?? 0} basePath={basePath} /></div>
    </AdminPage>
  );
}
