'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireRole } from '@/lib/auth/requireRole';
import { fail } from '@/lib/admin/fail';
import { TRIAGE } from '@/lib/ipd/constants';

const UUID = /^[0-9a-f-]{36}$/i;
const PATH = '/admin/emergency';
const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim().replace(/\s+/g, ' ');

function done(message: string): never {
  revalidatePath(PATH);
  revalidatePath('/admin/dashboard');
  redirect(`${PATH}?ok=${encodeURIComponent(message)}`);
}

export async function registerArrival(formData: FormData) {
  const { user } = await requireRole(['admin', 'compounder', 'doctor']);
  const name = str(formData, 'patient_name') || 'Unknown patient';
  const ageRaw = str(formData, 'age');
  const age = ageRaw ? Number(ageRaw) : null;
  const sex = str(formData, 'sex') || null;
  const phone = str(formData, 'phone').slice(0, 20) || null;
  const complaint = str(formData, 'complaint');
  const triage = str(formData, 'triage') || 'yellow';
  if (name.length > 120) fail(PATH, 'Name is too long');
  if (age !== null && (!Number.isInteger(age) || age < 0 || age > 130)) fail(PATH, 'Age must be 0 to 130');
  if (sex && !['male', 'female', 'other'].includes(sex)) fail(PATH, 'Invalid sex');
  if (complaint.length < 2) fail(PATH, 'Write the main complaint');
  if (!(TRIAGE as readonly string[]).includes(triage)) fail(PATH, 'Choose a triage colour');
  // Link to a registered patient when the phone number matches exactly one record.
  let patientId: string | null = null;
  if (phone) {
    const { data } = await supabaseAdmin.from('patients').select('id').eq('mobile_no', phone).limit(2);
    if (data?.length === 1) patientId = data[0].id;
  }
  const { error } = await supabaseAdmin.from('emergency_cases').insert({
    patient_name: name, age, sex, phone, complaint: complaint.slice(0, 500), triage, patient_id: patientId, created_by: user.id,
  });
  if (error) fail(PATH, 'Could not register the arrival');
  done('Arrival registered');
}

export async function updateCase(formData: FormData) {
  const { user } = await requireRole(['admin', 'compounder', 'doctor']);
  const id = str(formData, 'id');
  const action = str(formData, 'action');
  if (!UUID.test(id)) fail(PATH, 'Invalid case');
  const { data: c } = await supabaseAdmin.from('emergency_cases').select('id, status, seen_at').eq('id', id).maybeSingle();
  if (!c || !['waiting','in_treatment','observation'].includes(c.status)) fail(PATH, 'Case not found');
  const now = new Date().toISOString();
  const patch: Record<string, unknown> = {};
  if (action === 'treat') { patch.status = 'in_treatment'; patch.seen_at = c.seen_at ?? now; patch.assigned_doctor_id = user.id; }
  else if (action === 'observe') { patch.status = 'observation'; patch.seen_at = c.seen_at ?? now; }
  else if (action === 'discharge') { patch.status = 'discharged'; patch.closed_at = now; patch.seen_at = c.seen_at ?? now; }
  else if (action === 'refer') { patch.status = 'referred'; patch.closed_at = now; }
  else if (action === 'left') { patch.status = 'left'; patch.closed_at = now; }
  else if (action === 'retriage') {
    const t = str(formData, 'triage');
    if (!(TRIAGE as readonly string[]).includes(t)) fail(PATH, 'Choose a triage colour');
    patch.triage = t;
  } else if (action === 'admit') {
    redirect(`/admin/wards/admit?er=${id}`);
  } else fail(PATH, 'Unknown action');
  const { data, error } = await supabaseAdmin.from('emergency_cases').update(patch)
    .eq('id', id).eq('status', c.status).is('closed_at', null).select('id').maybeSingle();
  if (!data) fail(PATH, 'Case has changed. Refresh and try again.');
  if (error) fail(PATH, 'Could not update the case');
  done('Case updated');
}
