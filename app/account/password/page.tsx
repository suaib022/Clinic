import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { setOwnPassword } from './actions';

export default async function ChangePassword(props: { searchParams: Promise<{ error?: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const sp = await props.searchParams;
  return (
    <main className="main pt-5" style={{ background: 'var(--cl-bg)', minHeight: '100vh' }}>
      <div className="container" style={{ maxWidth: 460, paddingTop: 96 }}>
        <div className="admin-card admin-card-pad">
          <h1 className="admin-title" style={{ fontSize: 26 }}>Set your password</h1>
          <p className="admin-hint">Your account was created with a temporary password. Choose your own before continuing.</p>
          {sp.error && <div className="admin-alert error">{sp.error}</div>}
          <form action={setOwnPassword} className="admin-form">
            <label htmlFor="password">New password (12+ characters)</label>
            <input id="password" name="password" type="password" minLength={12} required autoComplete="new-password" className="admin-select w-100 mb-3" />
            <label htmlFor="confirm">Repeat new password</label>
            <input id="confirm" name="confirm" type="password" minLength={12} required autoComplete="new-password" className="admin-select w-100 mb-3" />
            <button className="btn admin-btn-primary w-100" type="submit">Save password</button>
          </form>
        </div>
      </div>
    </main>
  );
}
