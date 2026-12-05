import React from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage, TableToolbar, Pagination, EmptyState, SortLink, PersonGrid, PersonCard } from '@/components/admin/ui';
import { parseListParams, ilikeTerm } from '@/lib/admin/listParams';

const SORTS: Record<string, string> = { name: 'full_name', email: 'email' };

export default async function AdminDoctors(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { role } = await requireRole(['admin', 'doctor', 'compounder']);
  if (role !== 'admin') redirect('/login');

  const sp = await props.searchParams;
  const params = parseListParams(sp, { defaultSort: 'name', defaultDir: 'asc' });
  const basePath = '/admin/doctors';
  const supabase = await createClient();

  let query = supabase
    .from('users')
    .select('id, full_name, email, phone, avatar_url, doctors!inner ( doctor_id, consultation_fee )', { count: 'exact' })
    .eq('role', 'doctor');

  if (params.q) {
    const t = ilikeTerm(params.q);
    query = query.or(`full_name.ilike.${t},email.ilike.${t}`);
  }
  query = query.order(SORTS[params.sort] ?? 'full_name', { ascending: params.dir === 'asc' }).range(params.from, params.to);
  const { data: doctors, count, error } = await query;

  return (
    <AdminPage title="Doctors" subtitle="Doctor accounts, consultation fees and schedules.">
      <TableToolbar params={params} basePath={basePath} placeholder="Search doctors by name or email" />
      <div className="admin-sortbar">
        <span>Sort by</span>
        <SortLink label="Name" column="name" params={params} basePath={basePath} />
        <SortLink label="Email" column="email" params={params} basePath={basePath} />
      </div>

      {doctors?.length ? (
        <PersonGrid>
          {doctors.map((d: any) => (
            <PersonCard
              key={d.id}
              name={d.full_name ?? 'Unnamed doctor'}
              avatarUrl={d.avatar_url}
              subtitle={`Doctor ID ${d.doctors?.doctor_id ?? '—'}`}
              tag="Doctor"
              tagTone="blue"
              lines={[
                { icon: 'bi-envelope', text: d.email },
                { icon: 'bi-telephone', text: d.phone },
              ]}
              footnote={`Fee ৳ ${Number(d.doctors?.consultation_fee ?? 0).toLocaleString('en-US')}`}
              href={`/admin/doctors/${d.id}`}
            />
          ))}
        </PersonGrid>
      ) : (
        <EmptyState icon="bi-person-badge" title={error ? 'Could not load doctors' : 'No doctors match your search'} />
      )}

      <div className="admin-card"><Pagination params={params} total={count ?? 0} basePath={basePath} /></div>
    </AdminPage>
  );
}
