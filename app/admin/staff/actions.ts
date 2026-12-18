'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { requireRole } from '@/lib/auth/requireRole';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isStaffRole, newDoctorCode, tempPassword, STAFF_LABEL } from '@/lib/admin/staff';

const UUID = /^[0-9a-f-]{36}$/i;

// The temporary password is passed to the next page in a short-lived httpOnly cookie, never in a URL.
async function showOnce(uid: string, label: string, password: string) {
  (await cookies()).set('flash_staff_pw', `${uid}|${label}|${password}`, { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', maxAge: 120, path: '/admin/staff' });
}

export async function createStaff(formData: FormData) {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === '1') redirect('/admin/dashboard');
  await requireRole(['admin']);
  const name = String(formData.get('full_name') ?? '').trim().replace(/\s+/g, ' ');
  const role = String(formData.get('role') ?? '');
  const fee = Number(formData.get('fee') ?? 0);
  const phone = String(formData.get('phone') ?? '').trim() || null;
  if (name.length < 2 || name.length > 100) redirect(`/admin/staff/new?error=${encodeURIComponent('Name must be 2–100 characters')}`);
  if (!isStaffRole(role)) redirect(`/admin/staff/new?error=${encodeURIComponent('Choose a role')}`);
  if (role === 'doctor' && (!Number.isFinite(fee) || fee < 0 || fee > 100000)) redirect(`/admin/staff/new?error=${encodeURIComponent('Fee must be between 0 and 100000')}`);

  const password = tempPassword();
  const code = role === 'doctor' ? newDoctorCode() : null;
  const email = String(formData.get('email') ?? '').trim().toLowerCase()
    || (role === 'doctor' ? `${code!.toLowerCase()}@staff.clinic.local` : `${role}_${Date.now().toString(36)}@staff.clinic.local`);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) redirect(`/admin/staff/new?error=${encodeURIComponent('That email is not valid')}`);

  const { data: created, error: authError } = await supabaseAdmin.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { full_name: name, must_change_password: true },
  });
  if (authError || !created.user) redirect(`/admin/staff/new?error=${encodeURIComponent(authError?.message?.includes('already') ? 'An account with this email already exists' : 'Could not create the account')}`);
  const uid = created.user.id;

  const rollback = async () => { await supabaseAdmin.from('compounders').delete().eq('id', uid); await supabaseAdmin.from('doctors').delete().eq('id', uid); await supabaseAdmin.from('users').delete().eq('id', uid); await supabaseAdmin.auth.admin.deleteUser(uid); };
  const { error: userErr } = await supabaseAdmin.from('users').upsert({ id: uid, email, full_name: name, phone, role }, { onConflict: 'id' });
  if (userErr) { await rollback(); redirect(`/admin/staff/new?error=${encodeURIComponent('Could not save the account')}`); }
  if (role === 'doctor') {
    const { error } = await supabaseAdmin.from('doctors').upsert({ id: uid, doctor_id: code, consultation_fee: fee }, { onConflict: 'id' });
    if (error) { await rollback(); redirect(`/admin/staff/new?error=${encodeURIComponent('Could not create the doctor profile')}`); }
  }
  if (role === 'compounder') {
    const { error } = await supabaseAdmin.from('compounders').upsert({ id: uid }, { onConflict: 'id' });
    if (error) { await rollback(); redirect(`/admin/staff/new?error=${encodeURIComponent('Could not create the compounder profile')}`); }
  }
  await showOnce(uid, `${STAFF_LABEL[role]} ${email}`, password);
  revalidatePath('/admin/staff');
  redirect(`/admin/staff/${uid}?created=1`);
}

export async function resetStaffPassword(formData: FormData) {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === '1') redirect('/admin/dashboard');
  await requireRole(['admin']);
  const id = String(formData.get('id') ?? '');
  if (!UUID.test(id)) throw new Error('Invalid account');
  const { data: u } = await supabaseAdmin.from('users').select('email, role').eq('id', id).maybeSingle();
  if (!u || !isStaffRole(u.role)) redirect(`/admin/staff/${id}?error=${encodeURIComponent('Only staff accounts can be reset here')}`);
  const password = tempPassword();
  const { error } = await supabaseAdmin.auth.admin.updateUserById(id, { password, user_metadata: { must_change_password: true } });
  if (error) redirect(`/admin/staff/${id}?error=${encodeURIComponent('Could not reset the password')}`);
  await showOnce(id, `${STAFF_LABEL[u.role]} ${u.email}`, password);
  redirect(`/admin/staff/${id}?reset=1`);
}

// Removal only when nothing depends on the account. Otherwise the admin must keep the record.
export async function removeStaff(formData: FormData) {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === '1') redirect('/admin/dashboard');
  await requireRole(['admin']);
  const id = String(formData.get('id') ?? '');
  if (!UUID.test(id)) throw new Error('Invalid account');
  const { data: u } = await supabaseAdmin.from('users').select('role').eq('id', id).maybeSingle();
  if (!u || !isStaffRole(u.role)) redirect(`/admin/staff/${id}?error=${encodeURIComponent('Only staff accounts can be removed here')}`);
  const [appts, sched, leaves, comp] = await Promise.all([
    supabaseAdmin.from('appointments').select('id', { count: 'exact', head: true }).eq('doctor_id', id),
    supabaseAdmin.from('doctor_schedules').select('id', { count: 'exact', head: true }).eq('doctor_id', id),
    supabaseAdmin.from('doctor_leave_requests').select('id', { count: 'exact', head: true }).eq('doctor_id', id),
    supabaseAdmin.from('compounder_doctors').select('compounder_id', { count: 'exact', head: true }).eq('compounder_id', id),
  ]);
  if ((appts.count ?? 0) + (sched.count ?? 0) + (leaves.count ?? 0) + (comp.count ?? 0) > 0) {
    redirect(`/admin/staff/${id}?error=${encodeURIComponent('This account has appointments, schedules or leave records and cannot be removed. Keep it, or deactivate it once that option is available.')}`);
  }
  await supabaseAdmin.from('compounders').delete().eq('id', id);
  await supabaseAdmin.from('doctors').delete().eq('id', id);
  await supabaseAdmin.from('users').delete().eq('id', id);
  const { error } = await supabaseAdmin.auth.admin.deleteUser(id);
  if (error) redirect(`/admin/staff/${id}?error=${encodeURIComponent('Could not remove the sign-in account')}`);
  revalidatePath('/admin/staff');
  redirect('/admin/staff?removed=1');
}
