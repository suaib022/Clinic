'use server';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

// Staff with a temporary password must set their own before using the app.
export async function setOwnPassword(formData: FormData) {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === '1') redirect('/');
  const password = String(formData.get('password') ?? '');
  const confirm = String(formData.get('confirm') ?? '');
  if (password.length < 12) redirect('/account/password?error=' + encodeURIComponent('Use at least 12 characters'));
  if (password !== confirm) redirect('/account/password?error=' + encodeURIComponent('The two passwords do not match'));
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { error } = await supabase.auth.updateUser({ password, data: { must_change_password: false } });
  if (error) redirect('/account/password?error=' + encodeURIComponent('Could not change the password'));
  redirect('/');
}
