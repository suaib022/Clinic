'use server';

import { supabaseAdmin } from '@/lib/supabase/admin';
import { generateSlots } from '@/lib/slots';
import { addMinutes, format, parse } from 'date-fns';
import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { requireRole } from '@/lib/auth/requireRole';
import { headers } from 'next/headers';
import { submitFeedbackCore } from '@/lib/feedback/submit';
import { classifyComment } from '@/lib/feedback/classify';
import { writeClassification } from '@/lib/feedback/store';

export interface SubmitFeedbackInput {
    appointmentId: string;
    doctorRating: number;
    serviceRating: number;
    comment?: string;
    inputMethod?: 'typed' | 'voice';
}

export async function submitAppointmentFeedback(input: SubmitFeedbackInput) {
    try {
        await requireRole(['patient']);
        const supabase = await createClient();

        if (!input.appointmentId) {
            return { success: false, error: 'Appointment ID is required' };
        }

        // Gather request metadata (user-agent, ip, timestamp)
        const headerList = await headers();
        const userAgent = headerList.get('user-agent') || 'Unknown';
        const clientIp = headerList.get('x-forwarded-for') || headerList.get('x-real-ip') || '127.0.0.1';

        const metadata = {
            submitted_from: 'patient_portal',
            user_agent: userAgent,
            client_ip: clientIp,
            submitted_at: new Date().toISOString()
        };

        const result = await submitFeedbackCore({
            kind: 'appointment',
            input: {
                ratingA: Number(input.doctorRating),
                ratingB: Number(input.serviceRating),
                comment: input.comment ?? '',
                inputMethod: input.inputMethod ?? 'typed',
            },
            rpc: async () => {
                const { data, error } = await supabase.rpc('submit_appointment_feedback', {
                    p_appointment_id: input.appointmentId,
                    p_doctor_rating: Number(input.doctorRating),
                    p_service_rating: Number(input.serviceRating),
                    p_comment: input.comment?.trim() || null,
                    p_metadata: metadata,
                    p_input_method: input.inputMethod ?? 'typed',
                });
                return { data: data as string | null, error };
            },
            classify: (text) => classifyComment(text),
            setClassification: writeClassification,
        });

        if (!result.ok) {
            console.error('Error submitting feedback:', result.error);
            return { success: false, error: result.error };
        }

        revalidatePath('/patient/appointments');
        revalidatePath('/patient/dashboard');

        return {
            success: true,
            feedbackId: result.id,
            message: 'Thank you! Your feedback has been recorded successfully.'
        };
    } catch (err: any) {
        console.error('submitAppointmentFeedback error:', err);
        return { success: false, error: err.message || 'Failed to submit feedback' };
    }
}

export async function requestAppointmentRefund(appointmentId: string, reason?: string) {
    try {
        const { user } = await requireRole(['patient', 'admin']);
        const supabase = await createClient();

        if (!appointmentId) return { success: false, error: 'Appointment ID required' };

        const { data, error } = await supabase.rpc('process_patient_refund', {
            p_appointment_id: appointmentId,
            p_refund_reason: reason || 'Patient requested refund for cancelled schedule'
        });

        if (error) {
            return { success: false, error: error.message };
        }

        revalidatePath('/patient/appointments');
        revalidatePath('/patient/dashboard');

        return {
            success: true,
            refundedAmount: data?.refunded_amount,
            message: `Refund of BDT ${data?.refunded_amount || 0} processed successfully.`
        };
    } catch (err: any) {
        return { success: false, error: err.message || 'Failed to process refund' };
    }
}

export interface RebookAppointmentInput {
    oldAppointmentId: string;
    newDoctorId: string;
    newDate: string;
    newTime: string;
}

export async function rebookCancelledAppointment(input: RebookAppointmentInput) {
    try {
        const { user } = await requireRole(['patient', 'admin']);
        const supabase = await createClient();

        if (!input.oldAppointmentId || !input.newDoctorId || !input.newDate || !input.newTime) {
            return { success: false, error: 'All rebooking fields are required' };
        }

        // The database function only checks leave, so apply the normal booking rules (hours, breaks, taken slots) here.
        const { slots, slotDuration } = await generateSlots(supabaseAdmin, input.newDoctorId, input.newDate);
        const time = input.newTime.length === 5 ? `${input.newTime}:00` : input.newTime;
        if (!slots.some(s => s.start_time === time && s.available)) {
            return { success: false, error: 'That time is not available. Please pick another slot.' };
        }

        const { data, error } = await supabase.rpc('rebook_cancelled_appointment', {
            p_old_appointment_id: input.oldAppointmentId,
            p_new_doctor_id: input.newDoctorId,
            p_new_date: input.newDate,
            p_new_time: input.newTime
        });

        if (error) {
            return { success: false, error: error.message };
        }

        // The function leaves these empty or fixed at 15 minutes; the queue estimates need them.
        if (data?.new_appointment_id) {
            await supabaseAdmin.from('appointments').update({
                slot_minutes: slotDuration,
                scheduled_start: `${input.newDate}T${time}+06:00`,
                end_time: format(addMinutes(parse(time, 'HH:mm:ss', new Date()), slotDuration), 'HH:mm:ss'),
            }).eq('id', data.new_appointment_id);
        }

        revalidatePath('/patient/appointments');
        revalidatePath('/patient/dashboard');

        return {
            success: true,
            newAppointmentId: data?.new_appointment_id,
            serialNo: data?.serial_no,
            doctorName: data?.doctor_name,
            feeTransferred: data?.fee_transferred,
            message: `Appointment successfully rebooked with Dr. ${data?.doctor_name} on ${data?.date} (Serial #${data?.serial_no}).`
        };
    } catch (err: any) {
        return { success: false, error: err.message || 'Failed to rebook appointment' };
    }
}

