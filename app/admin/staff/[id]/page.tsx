import React from 'react';
import { redirect, notFound } from 'next/navigation';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage, EmptyState, StatusBadge } from '@/components/admin/ui';
import SubmitButton from '@/components/admin/SubmitButton';
import { resetStaffPassword, removeStaff } from '../actions';
import { isStaffRole, STAFF_LABEL } from '@/lib/admin/staff';

export default async function AdminStaffDetail(props: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { role } = await requireRole(['admin']);
  if (role !== 'admin') redirect('/login');
  const { id } = await props.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const sp = await props.searchParams;
  const supabase = await createClient();
  const { data: u } = await supabase.from('users').select('id, full_name, email, phone, role, created_at').eq('id', id).maybeSingle();
  if (!u || !isStaffRole(u.role)) notFound();

  // One-time temporary password (short-lived cookie set by create or reset).
  const flash = (await cookies()).get('flash_staff_pw')?.value;
  const [flashId, flashLabel, flashPw] = flash ? flash.split('|') : [];
  const showPw = flashId === id && flashPw;

  return (
    <AdminPage title={u.full_name ?? 'Staff account'} subtitle={`${STAFF_LABEL[u.role as keyof typeof STAFF_LABEL]} · ${u.email ?? ''}`}
      actions={<a className="btn admin-btn-ghost" href="/admin/staff">Back to staff</a>}>
      {sp.created && <div className="admin-alert ok">Account created.</div>}
      {sp.reset && <div className="admin-alert ok">Password reset.</div>}
      {sp.error && <div className="admin-alert error">{sp.error}</div>}
      {showPw && (
        <div className="admin-alert ok">
          Temporary password for {flashLabel}: <strong className="num">{flashPw}</strong>. Shown once. Give it to the person securely; they must change it at first sign-in.
        </div>
      )}
      <div className="row g-4">
        <div className="col-lg-6">
          <section className="admin-card admin-card-pad mb-4">
            <h2 className="admin-section-title">Profile</h2>
            <dl className="admin-dl">
              <div><dt>Name</dt><dd>{u.full_name ?? '—'}</dd></div>
              <div><dt>Email</dt><dd>{u.email ?? '—'}</dd></div>
              <div><dt>Phone</dt><dd>{u.phone ?? '—'}</dd></div>
              <div><dt>Role</dt><dd><StatusBadge status={STAFF_LABEL[u.role as keyof typeof STAFF_LABEL]} /></dd></div>
            </dl>
          </section>
          <section className="admin-card admin-card-pad">
            <h2 className="admin-section-title">Reset password</h2>
            <p className="admin-hint">Generates a new temporary password and signs the person out at the next sign-in.</p>
            <form action={resetStaffPassword}>
              <input type="hidden" name="id" value={id} />
              <SubmitButton className="btn admin-btn-primary w-100" pendingLabel="Resetting…" confirm="Reset this person's password? Their current password will stop working.">Reset password</SubmitButton>
            </form>
          </section>
        </div>
        <div className="col-lg-6">
          <section className="admin-card admin-card-pad">
            <h2 className="admin-section-title">Remove account</h2>
            <p className="admin-hint">Only possible when the account has no appointments, schedules, leave records or compounder links. Otherwise keep the record.</p>
            <form action={removeStaff}>
              <input type="hidden" name="id" value={id} />
              <SubmitButton className="btn w-100 admin-btn-danger" pendingLabel="Removing…" confirm="Remove this account permanently?">Remove account</SubmitButton>
            </form>
          </section>
        </div>
      </div>
    </AdminPage>
  );
}
