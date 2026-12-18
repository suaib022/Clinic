import React from 'react';
import SubmitButton from '@/components/admin/SubmitButton';
import { redirect, notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage, EmptyState, StatusBadge } from '@/components/admin/ui';
import { changeUserRole } from '../actions';
import { ROLES } from '@/lib/admin/roles';

export default async function AdminUserDetail(props: { params: Promise<{ id: string }> }) {
  const { user: me, role } = await requireRole(['admin']);
  if (role !== 'admin') redirect('/login');
  const { id } = await props.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: u } = await supabase.from('users').select('id, full_name, email, phone, address, role, created_at').eq('id', id).maybeSingle();
  if (!u) notFound();
  const isSelf = u.id === me.id;

  // What each role can reach in this app (describes the existing route guards).
  const access: Record<string, string> = {
    admin: 'Everything in the admin area',
    doctor: 'Doctor dashboard, own appointments, own schedule and leave, patient records they treat',
    compounder: 'Compounder dashboard and queue for their assigned doctor',
    technician: 'Lab dashboard and lab queue',
    lab_staff: 'Lab dashboard and lab queue',
    patient: 'Own appointments, records, payments and notifications',
  };

  return (
    <AdminPage title={u.full_name ?? 'User'} subtitle={u.email ?? 'No email'} actions={<a className="btn admin-btn-ghost" href="/admin/users">Back to users</a>}>
      <div className="row g-4">
        <div className="col-lg-5">
          <section className="admin-card admin-card-pad mb-4">
            <h2 className="admin-section-title">Current role</h2>
            <p><StatusBadge status={u.role} /></p>
            {access[u.role] ? <p className="admin-hint">{access[u.role]}</p> : <p className="admin-hint">Access for this role is set in the route guards.</p>}
            <form action={changeUserRole} className="admin-form">
              <input type="hidden" name="id" value={u.id} />
              <label htmlFor="role">Change role</label>
              <select key={u.role} id="role" name="role" defaultValue={u.role} className="admin-select w-100 mb-3" disabled={isSelf}>
                {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
              <SubmitButton className="btn admin-btn-primary w-100" pendingLabel="Saving…" disabled={isSelf} confirm="Change this user's role? Their access will change immediately.">Save role</SubmitButton>
              {isSelf && <p className="admin-hint mt-2">You cannot change your own role.</p>}
            </form>
          </section>
          <section className="admin-card admin-card-pad">
            <h2 className="admin-section-title">Activate / deactivate</h2>
            <EmptyState icon="bi-toggle-off" title="Not available yet" text="Accounts have no active or inactive flag in the database. Adding one needs a schema change." />
          </section>
        </div>
        <div className="col-lg-7">
          <section className="admin-card admin-card-pad">
            <h2 className="admin-section-title">Profile</h2>
            <dl className="admin-dl">
              <div><dt>Name</dt><dd>{u.full_name ?? '—'}</dd></div>
              <div><dt>Email</dt><dd>{u.email ?? '—'}</dd></div>
              <div><dt>Phone</dt><dd>{u.phone ?? '—'}</dd></div>
              <div><dt>Address</dt><dd>{u.address ?? '—'}</dd></div>
              <div><dt>Created</dt><dd>{new Date(u.created_at).toLocaleDateString('en-GB', { timeZone: 'Asia/Dhaka' })}</dd></div>
            </dl>
          </section>
        </div>
      </div>
    </AdminPage>
  );
}
