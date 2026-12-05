import React from 'react';
import SubmitButton from '@/components/admin/SubmitButton';
import { redirect } from 'next/navigation';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage, EmptyState } from '@/components/admin/ui';
import PatientFields from '../patient-form';
import { registerPatient } from '../actions';

export default async function AdminRegisterPatient(props: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { role } = await requireRole(['admin']);
  if (role !== 'admin') redirect('/login');
  const sp = await props.searchParams;
  return (
    <AdminPage title="Register patient" subtitle="Creates the patient record and a sign-in PIN. The PIN is shown once, after saving."
      actions={<a className="btn admin-btn-ghost" href="/admin/patients">Back to patients</a>}>
      {sp.error && <div className="admin-alert error">{sp.error}</div>}
      <form action={registerPatient} className="admin-card admin-card-pad admin-form">
        <PatientFields />
        <SubmitButton className="btn admin-btn-primary mt-4" pendingLabel="Registering…">Register patient</SubmitButton>
      </form>
    </AdminPage>
  );
}
