'use server';

import { supabaseAdmin } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';
import { todayDhaka, nowTimeDhaka } from '@/lib/format';
import { leaveError } from '@/lib/timeRules';
import { notifyLeaveRequest } from '@/lib/notifyAdmins';
import { requireRole } from '@/lib/auth/requireRole';

export async function submitLeaveRequest(formData: FormData) {
    const { user: { id: staffSession } } = await requireRole(['doctor']);
    
    if (!staffSession) {
        return { error: 'Not authenticated' };
    }

    const type = formData.get('type') as string;
    const startDate = formData.get('start_date') as string;
    const endDate = (type === 'partial_day' ? startDate : formData.get('end_date')) as string;
    const reason = formData.get('reason') as string;
    const startTime = formData.get('start_time') as string;
    const endTime = formData.get('end_time') as string;

    const { data: existing, error: readError } = await supabaseAdmin
        .from('doctor_leave_requests')
        .select('type, start_date, end_date, start_time, end_time')
        .eq('doctor_id', staffSession).in('status', ['pending', 'approved']).gte('end_date', todayDhaka());
    if (readError) return { error: 'Could not check your existing requests' };
    const problem = leaveError({ type, start_date: startDate, end_date: endDate, start_time: startTime, end_time: endTime }, existing ?? [], todayDhaka(), nowTimeDhaka());
    if (problem) return { error: problem };

    // RLS has no insert policy for doctors; doctor_id is always the signed-in doctor.
    const { data: created, error } = await supabaseAdmin
        .from('doctor_leave_requests')
        .insert({
            doctor_id: staffSession,
            type: type,
            start_date: startDate,
            end_date: endDate,
            start_time: type === 'partial_day' ? startTime : null,
            end_time: type === 'partial_day' ? endTime : null,
            reason: reason,
            status: 'pending'
        })
        .select('id, doctor_id, start_date, end_date')
        .single();

    if (error) {
        return { error: error.message };
    }

    await notifyLeaveRequest(created);
    revalidatePath('/doctor/leave');
    return { success: true };
}
