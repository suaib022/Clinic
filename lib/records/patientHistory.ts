import { supabaseAdmin } from '@/lib/supabase/admin';

export interface HistoryVisit {
    id: string;
    appointment_date: string;
    serial_no: number | null;
    visit_type: string | null;
    visit_reason: string | null;
    doctor: { full_name: string } | null;
}

/**
 * Every completed visit of a patient, whichever doctor saw them. Server only, and only call it
 * after the viewer has passed doctor_active_patient (appointments RLS shows doctors their own rows).
 */
export async function loadCompletedVisits(patientId: string): Promise<HistoryVisit[]> {
    const { data, error } = await supabaseAdmin
        .from('appointments')
        .select('id, appointment_date, serial_no, visit_type, visit_reason, doctor:users!appointments_doctor_id_fkey(full_name)')
        .eq('patient_id', patientId)
        .eq('status', 'completed')
        .order('appointment_date', { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []) as unknown as HistoryVisit[];
}
