'use server';
import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { notifyAppointment } from '@/lib/mail/notify';
import { requireRole } from '@/lib/auth/requireRole';
import { adminNextStatuses, statusRpc, rpcProblem } from '@/lib/appointmentStatus';
import { todayDhaka } from '@/lib/format';

export async function updateAppointmentStatus(formData: FormData) {
    await requireRole(['admin']);
    const id = String(formData.get('id') ?? '');
    const status = String(formData.get('status') ?? '');
    const back = new URLSearchParams(String(formData.get('back') ?? ''));
    const supabase = await createClient();

    // Read the current status here: the row on screen may be out of date.
    const { data: appt } = await supabase.from('appointments').select('status, appointment_date').eq('id', id).maybeSingle();
    let problem: string | null = null;
    const isToday = appt?.appointment_date === todayDhaka();
    if (!appt || !adminNextStatuses(appt.status, isToday).some((s) => s === status)) {
        problem = 'That change is not possible for this appointment any more.';
    } else {
        const call = statusRpc(appt.status, status, id, isToday);
        problem = rpcProblem(call
            ? await supabase.rpc(call.fn, call.args)
            : await supabase.from('appointments').update({ status }).eq('id', id));
        if (problem) console.error('Update appointment status error:', problem);
        else if (status === 'cancelled') after(() => notifyAppointment('cancelled', id));
    }
    revalidatePath('/admin/appointments');
    revalidatePath('/patient/records');
    revalidatePath('/doctor/appointments');
    revalidatePath('/patient/dashboard');
    back.set(problem ? 'error' : 'updated', problem ?? '1');
    redirect(`/admin/appointments?${back}`);
}
