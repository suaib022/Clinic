'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireRole } from '@/lib/auth/requireRole';
import { fail } from '@/lib/admin/fail';
import { ROLES } from '@/lib/admin/roles';

export async function changeUserRole(formData: FormData) {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === '1') redirect('/admin/dashboard');
  const { user } = await requireRole(['admin']);
  const id = String(formData.get('id') ?? '');
  const role = String(formData.get('role') ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) fail(`/admin/users/${formData.get('id')}`, 'Invalid user');
  if (!(ROLES as readonly string[]).includes(role)) fail(`/admin/users/${formData.get('id')}`, 'Unknown role');
  if (id === user.id) fail(`/admin/users/${formData.get('id')}`, 'You cannot change your own role');

  // Never leave the system without an admin.
  const { data: target } = await supabaseAdmin.from('users').select('role').eq('id', id).maybeSingle();
  if (target?.role === 'admin' && role !== 'admin') {
    const { count } = await supabaseAdmin.from('users').select('*', { count: 'exact', head: true }).eq('role', 'admin');
    if ((count ?? 0) <= 1) fail(`/admin/users/${formData.get('id')}`, 'At least one admin must remain');
  }
  // RLS silently ignores this update for admins (0 rows, no error): use the service role after requireRole.
  const { data, error } = await supabaseAdmin.from('users').update({ role }).eq('id', id).select('id');
  if (error || !data?.length) fail(`/admin/users/${formData.get('id')}`, 'Could not change the role');
  revalidatePath(`/admin/users/${id}`);
  revalidatePath('/admin/users');
}
