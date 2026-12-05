import React from 'react';
import SubmitButton from '@/components/admin/SubmitButton';
import { redirect, notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage } from '@/components/admin/ui';
import PatientFields from '../../patient-form';
import { updatePatient } from '../../actions';

export default async function AdminEditPatient(props: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { role } = await requireRole(['admin']);
  if (role !== 'admin') redirect('/login');
  const { id } = await props.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const sp = await props.searchParams;
  const supabase = await createClient();
  const { data: p } = await supabase.from('patients').select('id, uhid, full_name, father_name, gender, dob, mobile_no, address, city, state, country').eq('id', id).maybeSingle();
  if (!p) notFound();
  return (
    <AdminPage title="Edit patient" subtitle={p.uhid ?? ''} actions={<a className="btn admin-btn-ghost" href={`/admin/patients/${id}`}>Back to profile</a>}>
      {sp.error && <div className="admin-alert error">{sp.error}</div>}
      <form action={updatePatient} className="admin-card admin-card-pad admin-form">
        <input type="hidden" name="id" value={id} />
        <PatientFields values={p as any} />
        <SubmitButton className="btn admin-btn-primary mt-4" pendingLabel="Saving…">Save changes</SubmitButton>
        <p className="admin-hint mt-2">Email and sign-in details are not changed here.</p>
      </form>
    </AdminPage>
  );
}
