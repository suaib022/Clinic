import React from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage } from '@/components/admin/ui';
import AvatarPicker from '@/components/AvatarPicker';

// Only settings that are really stored are shown or editable here. The clinic name, hours and
// contact details are not saved in the database yet, so they are not offered as fields.
export default async function AdminSettings() {
  const { user, role } = await requireRole(['admin', 'doctor', 'compounder']);
  if (role !== 'admin') redirect('/login');
  const supabase = await createClient();
  const { data: me } = await supabase.from('users').select('full_name, email, phone, role, avatar_url').eq('id', user.id).maybeSingle();

  const areas = [
    { href: '/admin/specialities', title: 'Departments', text: 'Create departments and assign doctors to them.' },
    { href: '/admin/queue-settings', title: 'Queue settings', text: 'Live queue and decision-support configuration.' },
    { href: '/admin/lab-settings', title: 'Laboratory services', text: 'Lab lines and the tests offered.' },
    { href: '/admin/users', title: 'Users & roles', text: 'Change staff roles and review accounts.' },
    { href: '/admin/audit', title: 'Audit logs', text: 'Queue activity, record access and sign-in attempts.' },
  ];

  return (
    <AdminPage title="Settings" subtitle="Your account and the areas you can configure.">
      <div className="row g-4">
        <div className="col-lg-5">
          <section className="admin-card admin-card-pad">
            <h2 className="admin-section-title">Your account</h2>
            <AvatarPicker src={me?.avatar_url} name={me?.full_name ?? 'Me'} />
            <dl className="admin-dl">
              <div><dt>Name</dt><dd>{me?.full_name ?? '—'}</dd></div>
              <div><dt>Email</dt><dd>{me?.email ?? '—'}</dd></div>
              <div><dt>Phone</dt><dd>{me?.phone ?? '—'}</dd></div>
              <div><dt>Role</dt><dd className="text-capitalize">{me?.role ?? '—'}</dd></div>
            </dl>
            <p className="admin-hint mt-3">To change your password or PIN, use the sign-in settings of your account.</p>
          </section>
        </div>
        <div className="col-lg-7">
          <section className="admin-card admin-card-pad">
            <h2 className="admin-section-title">Configure</h2>
            <div className="admin-link-grid">
              {areas.map((a) => (
                <a key={a.href} href={a.href} className="admin-link-card">
                  <strong>{a.title}</strong>
                  <span>{a.text}</span>
                </a>
              ))}
            </div>
            <p className="admin-hint mt-3">Clinic name, opening hours and contact details are not stored in the database yet, so they are not editable here.</p>
          </section>
        </div>
      </div>
    </AdminPage>
  );
}
