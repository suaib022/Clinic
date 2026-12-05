import { requireRole } from '@/lib/auth/requireRole';
import { createClient } from '@/lib/supabase/server';
import { AdminPage } from '@/components/admin/ui';
import LabSettingsClient, { type LineRow, type TestRow } from './LabSettingsClient';

export const metadata = { title: 'Lab Settings' };

export default async function LabSettingsPage() {
  await requireRole(['admin']);
  const db = await createClient();
  const [{ data: lines }, { data: tests }] = await Promise.all([
    db.from('lab_lines').select('id, code, name, typical_min, active').order('sort_order').order('name'),
    db.from('lab_test_types').select('id, code, name, line_id, must_first, turnaround_min, active').order('name'),
  ]);
  return (
    <AdminPage title="Laboratory services" subtitle="Lab lines and the diagnostic tests offered. Changes apply to new orders.">
      <LabSettingsClient lines={(lines ?? []) as LineRow[]} tests={(tests ?? []) as TestRow[]} />
    </AdminPage>
  );
}
