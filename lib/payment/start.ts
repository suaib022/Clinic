import { supabaseAdmin } from '@/lib/supabase/admin';
import { initiatePayment } from '@/lib/payment/sslcommerz';

export type StartResult = { success: true; gatewayUrl: string; tran_id: string; sessionkey?: string } | { success: false; error: string; status: number };

/** Starts a gateway payment for one appointment. Shared by the website button and the emailed pay link. */
export async function startPayment(appointmentId: string, baseUrl: string): Promise<StartResult> {
    const { data: appt } = await supabaseAdmin
        .from('appointments')
        .select('id, doctor_id, patient_id, payment_status, status')
        .eq('id', appointmentId)
        .single();
    if (!appt) return { success: false, error: 'Appointment not found', status: 404 };
    if (appt.payment_status === 'paid') return { success: false, error: 'This appointment has already been paid for', status: 400 };
    if (appt.payment_status === 'refunded' || appt.status === 'cancelled' || appt.status === 'no_show') {
        return { success: false, error: 'This appointment can no longer be paid for', status: 400 };
    }

    const [{ data: patient }, { data: doctorUser }, { data: fee }] = await Promise.all([
        supabaseAdmin.from('patients').select('id, full_name, mobile_no, email, address, city').eq('id', appt.patient_id).single(),
        supabaseAdmin.from('users').select('id, full_name').eq('id', appt.doctor_id).single(),
        supabaseAdmin.from('doctors').select('consultation_fee').eq('id', appt.doctor_id).single(),
    ]);

    const result = await initiatePayment({
        baseUrl,
        appointmentId: appt.id,
        patientId: appt.patient_id,
        doctorId: appt.doctor_id,
        amount: Number(fee?.consultation_fee || 1200),
        patientName: patient?.full_name || 'Patient',
        patientEmail: patient?.email || undefined,
        patientPhone: patient?.mobile_no || '01700000000',
        patientAddress: patient?.address || 'Dhaka',
        patientCity: patient?.city || 'Dhaka',
        doctorName: doctorUser?.full_name || 'Consulting Doctor',
    });
    if (!result.success || !result.gatewayUrl) {
        return { success: false, error: result.error || 'Failed to initiate payment gateway', status: 500 };
    }
    return { success: true, gatewayUrl: result.gatewayUrl, tran_id: result.tran_id as string, sessionkey: result.sessionkey };
}
