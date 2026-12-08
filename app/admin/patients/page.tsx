import React from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage, TableToolbar, Pagination, EmptyState, SortLink, PersonGrid, PersonCard } from '@/components/admin/ui';
import { parseListParams, ilikeTerm } from '@/lib/admin/listParams';

const SORTS: Record<string, string> = { name: 'full_name', uhid: 'uhid', registered: 'created_at' };

export default async function AdminPatients(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { role } = await requireRole(['admin', 'doctor', 'compounder']);
  if (role !== 'admin') redirect('/login');

  const sp = await props.searchParams;
  const params = parseListParams(sp, { defaultSort: 'registered', defaultDir: 'desc' });
  const basePath = '/admin/patients';
  const gender = typeof sp.status === 'string' ? sp.status : ''; // gender filter reuses the status slot
  const supabase = await createClient();

  let query = supabase
    .from('patients')
    .select('id, uhid, full_name, mobile_no, email, gender, created_at', { count: 'exact' });

  if (params.q) {
    const t = ilikeTerm(params.q);
    query = query.or(`full_name.ilike.${t},uhid.ilike.${t},mobile_no.ilike.${t},email.ilike.${t}`);
  }
  if (gender) query = query.ilike('gender', gender); // stored both as 'Male' and 'male'
  if (params.dateFrom) query = query.gte('created_at', `${params.dateFrom}T00:00:00+06:00`);
  if (params.dateTo) query = query.lte('created_at', `${params.dateTo}T23:59:59.999+06:00`);

  const sortCol = SORTS[params.sort] ?? 'created_at';
  query = query.order(sortCol, { ascending: params.dir === 'asc' }).range(params.from, params.to);

  const { data: patients, count, error } = await query;

  return (
    <AdminPage
      title="Patients"
      subtitle="Search and manage every registered patient."
      actions={<a className="btn admin-btn-primary" href="/admin/patients/new">Register patient</a>}
    >
      <TableToolbar
        params={params}
        basePath={basePath}
        placeholder="Search by name, UHID, phone or email"
        filters={[{
          name: 'status', label: 'All genders', value: gender,
          options: [{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }, { value: 'other', label: 'Other' }],
        }]}
        dateRange
      />
      <div className="admin-sortbar">
        <span>Sort by</span>
        <SortLink label="Name" column="name" params={params} basePath={basePath} />
        <SortLink label="UHID" column="uhid" params={params} basePath={basePath} />
        <SortLink label="Registered" column="registered" params={params} basePath={basePath} />
      </div>

      {patients?.length ? (
        <PersonGrid>
          {patients.map((p: any) => (
            <PersonCard
              key={p.id}
              name={p.full_name ?? 'Unnamed patient'}
              subtitle={`UHID ${p.uhid ?? '—'}`}
              tag={p.gender ?? null}
              tagTone="gray"
              lines={[
                { icon: 'bi-envelope', text: p.email },
                { icon: 'bi-telephone', text: p.mobile_no },
              ]}
              footnote={`Registered ${new Date(p.created_at).toLocaleDateString('en-GB', { timeZone: 'Asia/Dhaka', day: '2-digit', month: 'short', year: 'numeric' })}`}
              href={`/admin/patients/${p.id}`}
              actionLabel="View"
            />
          ))}
        </PersonGrid>
      ) : (
        <EmptyState icon="bi-people" title={error ? 'Could not load patients' : 'No patients match your search'} text={error ? 'Please try again.' : 'Try a different name, UHID or phone, or clear the filters.'} />
      )}

      <div className="admin-card"><Pagination params={params} total={count ?? 0} basePath={basePath} /></div>
    </AdminPage>
  );
}
