import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/requireRole';
import AdminScheduleRequestsClient from '@/components/admin/AdminScheduleRequestsClient';
import { AdminPage } from '@/components/admin/ui';

export default async function AdminSchedulePage() {
  await requireRole(['admin']);
  const supabase = await createClient();

  // Leave and schedule-cancellation requests, newest first.
  const { data: requests } = await supabase
    .from('doctor_leave_requests')
    .select('id, doctor_id, type, start_date, end_date, reason, status, created_at, doctor:users!doctor_id(full_name, email)')
    .order('created_at', { ascending: false })
    .limit(500);

  return (
    <AdminPage
      title="Doctor schedule & leave"
      subtitle="Review leave applications and schedule cancellations. Approving a cancellation cancels the affected bookings and notifies patients."
    >
      <section className="admin-card admin-card-pad">
        <AdminScheduleRequestsClient initialRequests={requests || []} />
      </section>
    </AdminPage>
  );
}
