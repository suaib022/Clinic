import React from 'react';
import { redirect, notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage, EmptyState } from '@/components/admin/ui';
import { assignCompounderDoctor } from '../actions';

export default async function AdminCompounderDetail(props: { params: Promise<{ id: string }> }) {
  const { role } = await requireRole(['admin']);
  if (role !== 'admin') redirect('/login');
  const { id } = await props.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: comp } = await supabase
    .from('compounders')
    .select('id, assigned_doctor_id, users!compounders_id_fkey ( full_name, email, phone )')
    .eq('id', id).maybeSingle();
  if (!comp) notFound();
  const u: any = Array.isArray((comp as any).users) ? (comp as any).users[0] : (comp as any).users;

  const { data: doctors } = await supabase
    .from('users').select('id, full_name').eq('role', 'doctor').order('full_name').limit(500);

  return (
    <AdminPage
      title={u?.full_name ?? 'Compounder'}
      subtitle={u?.email ?? 'No email'}
      actions={<a className="btn admin-btn-ghost" href="/admin/compounders">Back to compounders</a>}
    >
      <div className="row g-4">
        <div className="col-lg-5">
          <section className="admin-card admin-card-pad">
            <h2 className="admin-section-title">Assigned doctor</h2>
            <form action={assignCompounderDoctor} className="admin-form">
              <input type="hidden" name="id" value={id} />
              <label htmlFor="doctor_id">Doctor</label>
              <select key={comp.assigned_doctor_id ?? ''} id="doctor_id" name="doctor_id" defaultValue={comp.assigned_doctor_id ?? ''} className="admin-select w-100 mb-3">
                <option value="">Unassigned</option>
                {(doctors ?? []).map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
              </select>
              <button className="btn admin-btn-primary w-100" type="submit">Save assignment</button>
            </form>
          </section>
        </div>
        <div className="col-lg-7">
          <section className="admin-card admin-card-pad">
            <h2 className="admin-section-title">Contact</h2>
            <dl className="admin-dl">
              <div><dt>Name</dt><dd>{u?.full_name ?? '—'}</dd></div>
              <div><dt>Email</dt><dd>{u?.email ?? '—'}</dd></div>
              <div><dt>Phone</dt><dd>{u?.phone ?? '—'}</dd></div>
            </dl>
            {!comp.assigned_doctor_id && <div className="mt-3"><EmptyState icon="bi-person-x" title="No doctor assigned yet" /></div>}
          </section>
        </div>
      </div>
    </AdminPage>
  );
}
