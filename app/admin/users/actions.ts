'use server';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireRole } from '@/lib/auth/requireRole';
import { ROLES } from '@/lib/admin/roles';

export async function changeUserRole(formData: FormData) {
  const { user } = await requireRole(['admin']);
  const id = String(formData.get('id') ?? '');
  const role = String(formData.get('role') ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('Invalid user');
  if (!(ROLES as readonly string[]).includes(role)) throw new Error('Unknown role');
  if (id === user.id) throw new Error('You cannot change your own role');

  // Never leave the system without an admin.
  const { data: target } = await supabaseAdmin.from('users').select('role').eq('id', id).maybeSingle();
  if (target?.role === 'admin' && role !== 'admin') {
    const { count } = await supabaseAdmin.from('users').select('*', { count: 'exact', head: true }).eq('role', 'admin');
    if ((count ?? 0) <= 1) throw new Error('At least one admin must remain');
  }
  const supabase = await createClient();
  const { error } = await supabase.from('users').update({ role }).eq('id', id);
  if (error) throw new Error('Could not change the role');
  revalidatePath(`/admin/users/${id}`);
  revalidatePath('/admin/users');
}
