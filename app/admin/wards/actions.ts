'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireRole } from '@/lib/auth/requireRole';
import { fail } from '@/lib/admin/fail';
import { WARD_KINDS, STARTER_LAYOUT, BED_STATUSES, DISCHARGE_STATUSES } from '@/lib/ipd/constants';

const UUID = /^[0-9a-f-]{36}$/i;
const PATH = '/admin/wards';
const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim().replace(/\s+/g, ' ');

function done(message: string, path = PATH): never {
  revalidatePath(PATH);
  revalidatePath('/admin/emergency');
  revalidatePath('/admin/dashboard');
  redirect(`${path}?ok=${encodeURIComponent(message)}`);
}

function ipdError(e: { message?: string } | null, path = PATH): never {
  const m = e?.message ?? '';
  if (m.includes('IPD_BED_NOT_FREE') || m.includes('admissions_one_active_per_bed')) fail(path, 'That bed is no longer free. Pick another bed.');
  if (m.includes('IPD_CASE_')) fail('/admin/emergency', 'The emergency case changed. Please review it before admission.');
  if (m.includes('IPD_BED_NOT_FOUND')) fail(path, 'Bed not found.');
  if (m.includes('IPD_NOT_ADMITTED')) fail(path, 'This patient is no longer admitted.');
  fail(path, 'Could not save. Please try again.');
}

export async function createWard(formData: FormData) {
  await requireRole(['admin']);
  const name = str(formData, 'name');
  const kind = str(formData, 'kind');
  const floor = str(formData, 'floor') || null;
  const beds = Number(formData.get('beds') ?? 0);
  const rate = Number(formData.get('rate') ?? 0);
  const prefix = (str(formData, 'prefix') || name.slice(0, 1)).toUpperCase().slice(0, 6);
  if (name.length < 2 || name.length > 80) fail(PATH, 'Ward name must be 2 to 80 characters');
  if (!(WARD_KINDS as readonly string[]).includes(kind)) fail(PATH, 'Choose a ward type');
  if (!Number.isInteger(beds) || beds < 1 || beds > 200) fail(PATH, 'Number of beds must be 1 to 200');
  if (!Number.isFinite(rate) || rate < 0 || rate > 1_000_000) fail(PATH, 'Daily rate must be 0 or more');
  const { data: ward, error } = await supabaseAdmin.from('wards').insert({ name, kind, floor }).select('id').single();
  if (error || !ward) fail(PATH, error?.code === '23505' ? 'A ward with that name already exists' : 'Could not create the ward');
  const rows = Array.from({ length: beds }, (_, i) => ({ ward_id: ward.id, label: `${prefix}-${String(i + 1).padStart(2, '0')}`, daily_rate: rate }));
  const { error: bedErr } = await supabaseAdmin.from('beds').insert(rows);
  if (bedErr) fail(PATH, 'Ward created, but its beds could not be added');
  done(`${name} added with ${beds} beds`);
}

export async function loadStarterLayout() {
  await requireRole(['admin']);
  const { count } = await supabaseAdmin.from('wards').select('*', { count: 'exact', head: true });
  if ((count ?? 0) > 0) fail(PATH, 'Wards already exist. Add more with the form instead.');
  for (const [i, w] of STARTER_LAYOUT.entries()) {
    const { data: ward, error } = await supabaseAdmin.from('wards').insert({ name: w.name, kind: w.kind, floor: w.floor, sort_order: i }).select('id').single();
    if (error || !ward) fail(PATH, 'Could not create the starter wards');
    await supabaseAdmin.from('beds').insert(Array.from({ length: w.beds }, (_, j) => ({ ward_id: ward.id, label: `${w.prefix}-${String(j + 1).padStart(2, '0')}`, daily_rate: w.rate })));
  }
  done('Starter layout created: 6 wards, 50 beds');
}

export async function addBeds(formData: FormData) {
  await requireRole(['admin']);
  const wardId = str(formData, 'ward_id');
  const n = Number(formData.get('count') ?? 0);
  if (!UUID.test(wardId) || !Number.isInteger(n) || n < 1 || n > 50) fail(PATH, 'Choose 1 to 50 beds');
  const { data: existing } = await supabaseAdmin.from('beds').select('label, daily_rate').eq('ward_id', wardId);
  const labels = new Set((existing ?? []).map((b) => b.label));
  const prefix = (existing?.[0]?.label.split('-')[0]) || 'B';
  const rate = existing?.[0]?.daily_rate ?? 0;
  const rows: { ward_id: string; label: string; daily_rate: number }[] = [];
  for (let i = 1; rows.length < n && i < 1000; i++) {
    const label = `${prefix}-${String(i).padStart(2, '0')}`;
    if (!labels.has(label)) rows.push({ ward_id: wardId, label, daily_rate: Number(rate) });
  }
  const { error } = await supabaseAdmin.from('beds').insert(rows);
  if (error) fail(PATH, 'Could not add beds');
  done(`${rows.length} bed${rows.length > 1 ? 's' : ''} added`);
}

export async function setBedStatus(formData: FormData) {
  await requireRole(['admin', 'compounder']);
  const id = str(formData, 'bed_id');
  const status = str(formData, 'status');
  if (!UUID.test(id) || !(BED_STATUSES as readonly string[]).includes(status) || status === 'occupied') fail(PATH, 'Invalid bed status');
  // Check in the same statement as the write so a simultaneous admission wins.
  const { data, error } = await supabaseAdmin.from('beds').update({ status }).eq('id', id)
    .neq('status', 'occupied').select('id').maybeSingle();
  if (error || !data) fail(PATH, 'Bed unavailable. Refresh before changing its status.');
  done(`Bed marked ${status}`);
}

export async function admitPatient(formData: FormData) {
  const { user } = await requireRole(['admin', 'compounder', 'doctor']);
  const bed = str(formData, 'bed_id');
  const patientId = str(formData, 'patient_id');
  let name = str(formData, 'patient_name');
  const doctor = str(formData, 'doctor_id');
  const source = str(formData, 'source') || 'opd';
  const reason = str(formData, 'reason').slice(0, 500) || null;
  const emergency = str(formData, 'emergency_id');
  const back = PATH + '/admit?bed=' + encodeURIComponent(bed) + (emergency ? '&er=' + encodeURIComponent(emergency) : '');
  if (emergency && (!UUID.test(emergency) || source !== 'emergency')) fail(back, 'Check emergency referral');
  if (!UUID.test(bed)) fail(PATH, 'Choose a bed');
  if (patientId && !UUID.test(patientId)) fail(back, 'Invalid patient');
  if (patientId) {
    const { data: p } = await supabaseAdmin.from('patients').select('full_name').eq('id', patientId).maybeSingle();
    if (!p) fail(back, 'Patient not found');
    name = p.full_name;
  }
  if (!name || name.length < 2) fail(back, 'Choose a registered patient or type the patient name');
  if (!['opd', 'emergency', 'referral', 'direct'].includes(source)) fail(back, 'Invalid admission source');
  const { error } = await supabaseAdmin.rpc('ipd_admit', {
    p_bed: bed, p_patient: patientId || null, p_name: name, p_doctor: UUID.test(doctor) ? doctor : null,
    p_source: source, p_reason: reason, p_by: user.id, p_emergency: UUID.test(emergency) ? emergency : null,
  });
  if (error) ipdError(error, back);
  done('Patient admitted');
}

export async function dischargePatient(formData: FormData) {
  await requireRole(['admin', 'compounder', 'doctor']);
  const id = str(formData, 'admission_id');
  const status = str(formData, 'status') || 'discharged';
  const note = str(formData, 'note').slice(0, 1000) || null;
  if (!UUID.test(id) || !(DISCHARGE_STATUSES as readonly string[]).includes(status)) fail(PATH, 'Invalid discharge');
  const { error } = await supabaseAdmin.rpc('ipd_discharge', { p_admission: id, p_status: status, p_note: note });
  if (error) ipdError(error);
  done('Discharge saved. The bed is marked for cleaning.', PATH + '/discharges/' + id);
}

export async function transferPatient(formData: FormData) {
  await requireRole(['admin', 'compounder', 'doctor']);
  const id = str(formData, 'admission_id');
  const to = str(formData, 'to_bed');
  if (!UUID.test(id) || !UUID.test(to)) fail(PATH, 'Choose the new bed');
  const { error } = await supabaseAdmin.rpc('ipd_transfer', { p_admission: id, p_to_bed: to });
  if (error) ipdError(error);
  done('Patient moved to the new bed');
}
