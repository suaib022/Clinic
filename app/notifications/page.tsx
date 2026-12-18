import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import NotificationsList from '@/components/notifications/NotificationsList';

export const metadata = { title: 'Notifications' };

/** Full notifications page for every role (each user sees only their own, enforced by RLS). */
export default async function NotificationsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  return (
    <main className="main pt-5" style={{ backgroundColor: '#F6FAF9' }}>
      <div className="d-flex align-items-stretch" style={{ minHeight: 'calc(100vh - 100px)' }}>
        <div className="flex-grow-1 p-3 p-md-5">
          <div className="container-fluid" style={{ maxWidth: 1100 }}>
            <h2 className="mb-4 pb-3 fw-bold" style={{ color: '#08826F', borderBottom: '1px solid #E2EBE8', fontSize: '28px' }}>
              <i className="bi bi-bell-fill me-2" aria-hidden="true"></i>Notifications Center
            </h2>
            <NotificationsList userId={user.id} />
          </div>
        </div>
      </div>
    </main>
  );
}
