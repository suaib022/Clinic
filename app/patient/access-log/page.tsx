import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/requireRole';
import AccessLogClient, { type AccessEntry } from './AccessLogClient';

export default async function AccessLogPage({ searchParams }: { searchParams: Promise<{ entry?: string }> }) {
    const { user } = await requireRole(['patient']);
    const supabase = await createClient();
    const { entry } = await searchParams;

    const { data: patients } = await supabase.from('patients').select('id, full_name').eq('auth_user_id', user.id);
    await supabase.rpc('flush_stale_access_views');

    const ids = (patients || []).map((p) => p.id);
    // A profile visit appears once the visitor has left (ended_at).
    const { data: logs } = ids.length
        ? await supabase
            .from('medical_records_access_log')
            .select('id, patient_id, role, action, access_type, accessor_label, details, created_at, ended_at')
            .in('patient_id', ids)
            .neq('accessed_by', user.id)
            .not('ended_at', 'is', null)
            .order('created_at', { ascending: false })
            .limit(500)
        : { data: [] };

    return (
        <main className="main pt-5" style={{ backgroundColor: '#F5F9FC', minHeight: 'calc(100vh - 100px)' }}>
            <div className="p-4 p-md-5">
                <AccessLogClient key={entry || 'all'} patients={patients || []} logs={(logs || []) as AccessEntry[]} openId={entry} />
            </div>
        </main>
    );
}
