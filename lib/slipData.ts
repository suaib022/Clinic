import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { slipViewer } from '@/lib/slipAccess';

/** Everything a slip shows, or null when the signed-in user may not see it. */
export async function loadSlip(appointmentId?: string, tranId?: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    if (!appointmentId && tranId) {
        const { data } = await supabaseAdmin.from('payments').select('appointment_id').eq('tran_id', tranId).maybeSingle();
        appointmentId = data?.appointment_id ?? undefined;
    }
    if (!appointmentId) return null;

    const { data: appointment } = await supabaseAdmin.from('appointments').select('*').eq('id', appointmentId).maybeSingle();
    if (!appointment) return null;

    const [{ data: me }, { data: patient }] = await Promise.all([
        supabaseAdmin.from('users').select('role').eq('id', user.id).maybeSingle(),
        supabaseAdmin.from('patients').select('*').eq('id', appointment.patient_id).maybeSingle(),
    ]);
    const viewer = slipViewer(me?.role, user.id, patient?.auth_user_id);
    if (!viewer) return null;

    const [{ data: doctor }, { data: specs }, { data: payments }] = await Promise.all([
        supabaseAdmin.from('users').select('id, full_name, avatar_url').eq('id', appointment.doctor_id).maybeSingle(),
        supabaseAdmin.from('doctor_specialities').select('specialities(name)').eq('doctor_id', appointment.doctor_id),
        supabaseAdmin.from('payments').select('*').eq('appointment_id', appointment.id).order('created_at', { ascending: false }),
    ]);
    const specialityName = specs?.map((s: any) => s.specialities?.name).filter(Boolean).join(', ') || 'General Consultation';
    // A later abandoned retry must not hide the payment that went through.
    const payment = payments?.find((p) => p.status === 'completed') ?? payments?.[0] ?? null;
    const back = viewer === 'admin'
        ? { href: '/admin/billing', label: 'Back to Billing' }
        : { href: '/patient/appointments', label: 'Back to My Appointments' };

    return { viewer, back, appointment, patient, doctor, specialityName, payment };
}

/** For a payer who is not signed in: booking basics only, and only with both ids of a completed payment. */
export async function loadReceipt(appointmentId?: string, tranId?: string) {
    if (!appointmentId || !tranId) return null;
    const { data: payment } = await supabaseAdmin.from('payments').select('amount')
        .eq('tran_id', tranId).eq('appointment_id', appointmentId).eq('status', 'completed').maybeSingle();
    if (!payment) return null;
    const { data: appointment } = await supabaseAdmin.from('appointments')
        .select('serial_no, appointment_date, start_time, doctor_id').eq('id', appointmentId).maybeSingle();
    if (!appointment) return null;
    const { data: doctor } = await supabaseAdmin.from('users').select('full_name').eq('id', appointment.doctor_id).maybeSingle();
    return { appointment, doctorName: doctor?.full_name as string | undefined, amount: payment.amount, tranId };
}
