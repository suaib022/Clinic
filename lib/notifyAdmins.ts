import { supabaseAdmin } from '@/lib/supabase/admin';
import { formatDate } from '@/lib/format';

/** Tells every admin a leave request is waiting. A failure here must not lose the request itself. */
export async function notifyLeaveRequest(leave: { id: string; doctor_id: string; start_date: string; end_date: string }) {
    const [{ data: admins }, { data: doctor }] = await Promise.all([
        supabaseAdmin.from('users').select('id').eq('role', 'admin'),
        supabaseAdmin.from('users').select('full_name').eq('id', leave.doctor_id).maybeSingle(),
    ]);
    const dates = leave.start_date === leave.end_date ? formatDate(leave.start_date) : `${formatDate(leave.start_date)} to ${formatDate(leave.end_date)}`;
    const { error } = await supabaseAdmin.from('notifications').upsert(
        (admins ?? []).map((a) => ({
            user_id: a.id,
            doctor_id: leave.doctor_id,
            type: 'leave_request',
            title: 'Leave request to review',
            body: `${doctor?.full_name ?? 'A doctor'} asked for leave on ${dates}.`.slice(0, 500),
            link: '/admin/schedule',
            dedupe_key: `leave_request:${leave.id}`,
        })),
        { onConflict: 'user_id,dedupe_key', ignoreDuplicates: true },
    );
    if (error) console.error('[notifyLeaveRequest]', error.message);
}
