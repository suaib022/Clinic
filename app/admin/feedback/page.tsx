import React from 'react';
import { AdminPage } from '@/components/admin/ui';
import FeedbackBoard from '@/components/feedback/FeedbackBoard';
import { requireRole } from '@/lib/auth/requireRole';
import { createClient } from '@/lib/supabase/server';
import { loadAppointmentFeedback, loadLabFeedback, summaryOf } from '@/lib/feedback/query';

export const dynamic = 'force-dynamic';


export default async function AdminFeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; cat?: string }>;
}) {
  await requireRole(['admin']);
  const supabase = await createClient();
  const sp = await searchParams;
  const kind = sp.kind === 'lab' ? 'lab' : 'doctor';
  const cat = ['positive', 'negative', 'improvement', 'staff'].includes(sp.cat ?? '') ? (sp.cat as string) : null;

  const rows = kind === 'lab' ? await loadLabFeedback(supabase) : await loadAppointmentFeedback(supabase);
  const summary = summaryOf(rows);
  const base = `/admin/feedback?kind=${kind}`;

  return (
    <AdminPage title="Patient feedback" subtitle="What patients say about doctor visits and lab tests.">
      <nav className="admin-tabs" aria-label="Feedback type">
        <a href="/admin/feedback?kind=doctor" className={`admin-tab ${kind === 'doctor' ? 'active' : ''}`}>Doctor visits</a>
        <a href="/admin/feedback?kind=lab" className={`admin-tab ${kind === 'lab' ? 'active' : ''}`}>Lab tests</a>
      </nav>
      <FeedbackBoard
        rows={rows}
        summary={summary}
        labelA={kind === 'lab' ? 'Test' : 'Doctor'}
        labelB="Staff"
        whoHeading={kind === 'lab' ? 'Test' : 'Doctor'}
        basePath={base}
        activeCategory={cat}
      />
    </AdminPage>
  );
}
