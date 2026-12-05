import React from 'react';
import { redirect } from 'next/navigation';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage } from '@/components/admin/ui';
import SubmitButton from '@/components/admin/SubmitButton';
import { createStaff } from '../actions';
import { STAFF_ROLES, STAFF_LABEL } from '@/lib/admin/staff';

export default async function AdminNewStaff(props: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { role } = await requireRole(['admin']);
  if (role !== 'admin') redirect('/login');
  const sp = await props.searchParams;
  return (
    <AdminPage title="Add staff account" subtitle="A temporary password is generated and shown once. The person must change it at their first sign-in."
      actions={<a className="btn admin-btn-ghost" href="/admin/staff">Back to staff</a>}>
      {sp.error && <div className="admin-alert error">{sp.error}</div>}
      <form action={createStaff} className="admin-card admin-card-pad admin-form">
        <div className="row g-3">
          <div className="col-md-6"><label htmlFor="full_name">Full name *</label><input id="full_name" name="full_name" required minLength={2} maxLength={100} className="admin-select w-100" /></div>
          <div className="col-md-6"><label htmlFor="role">Role *</label>
            <select id="role" name="role" required defaultValue="" className="admin-select w-100">
              <option value="" disabled>Choose</option>
              {STAFF_ROLES.map((r) => <option key={r} value={r}>{STAFF_LABEL[r]}</option>)}
            </select></div>
          <div className="col-md-6"><label htmlFor="email">Login email (optional)</label><input id="email" name="email" type="email" placeholder="Generated if left empty" className="admin-select w-100" /></div>
          <div className="col-md-6"><label htmlFor="phone">Phone</label><input id="phone" name="phone" placeholder="+8801712345678" className="admin-select w-100" /></div>
          <div className="col-md-6"><label htmlFor="fee">Consultation fee (doctors only, BDT)</label><input id="fee" name="fee" type="number" min={0} max={100000} step="1" defaultValue={0} className="admin-select w-100" /></div>
        </div>
        <SubmitButton className="btn admin-btn-primary mt-4" pendingLabel="Creating…">Create account</SubmitButton>
      </form>
    </AdminPage>
  );
}
