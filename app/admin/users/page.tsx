import React from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage, TableToolbar, Pagination, EmptyState, SortLink, PersonGrid, PersonCard } from '@/components/admin/ui';
import { parseListParams, ilikeTerm } from '@/lib/admin/listParams';
import { ROLES } from '@/lib/admin/roles';

const ROLE_TONE: Record<string, string> = { admin: 'red', doctor: 'blue', compounder: 'violet', technician: 'green', lab_staff: 'green', patient: 'gray' };

export default async function AdminUsers(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { role } = await requireRole(['admin']);
  if (role !== 'admin') redirect('/login');

  const sp = await props.searchParams;
  const params = parseListParams(sp, { defaultSort: 'name', defaultDir: 'asc' });
  const roleFilter = typeof sp.status === 'string' && (ROLES as readonly string[]).includes(sp.status) ? sp.status : '';
  const basePath = '/admin/users';
  const supabase = await createClient();

  let query = supabase.from('users').select('id, full_name, email, phone, role, avatar_url, created_at', { count: 'exact' });
  if (roleFilter) query = query.eq('role', roleFilter);
  if (params.q) {
    const t = ilikeTerm(params.q);
    query = query.or(`full_name.ilike.${t},email.ilike.${t},phone.ilike.${t}`);
  }
  const { data: rows, count, error } = await query
    .order(params.sort === 'role' ? 'role' : 'full_name', { ascending: params.dir === 'asc' })
    .range(params.from, params.to);

  return (
    <AdminPage title="Users & roles" subtitle="Staff and patient accounts, and the role each one holds.">
      <TableToolbar
        params={params}
        basePath={basePath}
        placeholder="Search by name, email or phone"
        filters={[{ name: 'status', label: 'All roles', value: roleFilter, options: ROLES.map((r) => ({ value: r, label: r })) }]}
      />
      <div className="admin-sortbar">
        <span>Sort by</span>
        <SortLink label="Name" column="name" params={params} basePath={basePath} />
        <SortLink label="Role" column="role" params={params} basePath={basePath} />
      </div>

      {rows?.length ? (
        <PersonGrid>
          {rows.map((u) => (
            <PersonCard
              key={u.id}
              name={u.full_name ?? 'No name'}
              avatarUrl={u.avatar_url}
              subtitle={u.email}
              tag={u.role}
              tagTone={ROLE_TONE[u.role] ?? 'gray'}
              lines={[{ icon: 'bi-telephone', text: u.phone }]}
              href={`/admin/users/${u.id}`}
            />
          ))}
        </PersonGrid>
      ) : (
        <EmptyState icon="bi-people" title={error ? 'Could not load users' : 'No users match these filters'} />
      )}

      <div className="admin-card"><Pagination params={params} total={count ?? 0} basePath={basePath} /></div>
    </AdminPage>
  );
}
