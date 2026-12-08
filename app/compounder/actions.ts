'use server';
import { statusRpc, rpcProblem } from '@/lib/appointmentStatus';
import { todayDhaka } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';
import { prescriptionUploadError } from '@/lib/records/uploadRules';
import { requireRole } from '@/lib/auth/requireRole';
import { closeEarlierDays } from '@/lib/queue/server';
import { after } from 'next/server';
import { processRecord } from '@/lib/extraction/processRecord';
import { delayError } from '@/lib/timeRules';

// ──── APPOINTMENT ACTIONS ────

export async function checkInAppointment(appointmentId: string) {
    const { user } = await requireRole(['compounder']);
    const supabase = await createClient();
    const call = statusRpc('scheduled', 'checked_in', appointmentId, true)!;
    const problem = rpcProblem(await supabase.rpc(call.fn, call.args));
    if (problem) return { success: false, error: friendlyError(problem) };
    revalidatePath('/compounder');
    return { success: true };
}

export async function undoCheckIn(appointmentId: string) {
    const { user } = await requireRole(['compounder']);
    const supabase = await createClient();
    const { error } = await supabase.rpc('undo_check_in', { p_id: appointmentId });
    if (error) return { success: false, error: friendlyError(error.message) };
    revalidatePath('/compounder');
    return { success: true };
}

export async function markNoShow(appointmentId: string, reason: string) {
    const { user } = await requireRole(['compounder']);
    const supabase = await createClient();
    const { data: appt } = await supabase.from('appointments').select('appointment_date').eq('id', appointmentId).maybeSingle();
    const call = statusRpc('scheduled', 'no_show', appointmentId, appt?.appointment_date === todayDhaka())!;
    const problem = rpcProblem(await supabase.rpc(call.fn, { ...call.args, p_reason: reason || 'Patient did not arrive' }));
    if (problem) return { success: false, error: friendlyError(problem) };
    revalidatePath('/compounder');
    return { success: true };
}

export async function setPriority(appointmentId: string, reason: string) {
    if (!reason?.trim()) return { success: false, error: 'Priority reason is required' };
    const { user } = await requireRole(['compounder']);
    const supabase = await createClient();
    const { error } = await supabase.rpc('set_priority', { p_id: appointmentId, p_reason: reason });
    if (error) return { success: false, error: friendlyError(error.message) };
    revalidatePath('/compounder');
    return { success: true };
}

export async function retractWalkIn(appointmentId: string) {
    const { user } = await requireRole(['compounder']);
    const supabase = await createClient();
    const { error } = await supabase.rpc('retract_walk_in', { p_id: appointmentId });
    if (error) return { success: false, error: friendlyError(error.message) };
    revalidatePath('/compounder');
    return { success: true };
}

export async function startConsultation(appointmentId: string) {
    const { user } = await requireRole(['compounder']);
    const supabase = await createClient();
    const { error } = await supabase.rpc('start_consultation', { p_id: appointmentId });
    if (error) return { success: false, error: friendlyError(error.message) };
    revalidatePath('/compounder');
    return { success: true };
}

export async function endConsultation(appointmentId: string) {
    const { user } = await requireRole(['compounder', 'doctor', 'admin']);
    const supabase = await createClient();
    const { error } = await supabase.rpc('end_consultation', { p_id: appointmentId });
    if (error) return { success: false, error: friendlyError(error.message) };
    revalidatePath('/compounder');
    revalidatePath('/compounder/bookings');
    revalidatePath('/doctor/appointments');
    return { success: true };
}

export async function completeConsultation(appointmentId: string) {
    const { user } = await requireRole(['compounder', 'doctor', 'admin']);
    const supabase = await createClient();
    const { error } = await supabase.rpc('complete_consultation', { p_id: appointmentId });
    if (error) return { success: false, error: friendlyError(error.message) };
    revalidatePath('/compounder');
    revalidatePath('/compounder/bookings');
    revalidatePath('/doctor/appointments');
    return { success: true };
}

export async function uploadVisitPrescription(formData: FormData) {
    const { user, role } = await requireRole(['compounder', 'doctor']);
    const appointmentId = formData.get('appointmentId') as string;
    const file = formData.get('file') as File;
    const notes = (formData.get('notes') as string) || '';

    if (!appointmentId) {
        return { success: false, error: 'Appointment ID is required' };
    }
    if (!file || file.size === 0) {
        return { success: false, error: 'Please select a prescription file to upload' };
    }

    try {
        // 1. Fetch appointment details
        const { data: appt, error: apptErr } = await supabaseAdmin
            .from('appointments')
            .select(`
                id,
                patient_id,
                doctor_id,
                appointment_date,
                status,
                serial_no,
                doctor:users!appointments_doctor_id_fkey(id, full_name),
                patient:patients!inner(id, full_name)
            `)
            .eq('id', appointmentId)
            .single();

        if (apptErr || !appt) {
            return { success: false, error: 'Appointment not found' };
        }

        const { data: compounder } = role === 'compounder'
            ? await supabaseAdmin.from('compounders').select('assigned_doctor_id').eq('id', user.id).maybeSingle()
            : { data: null };
        const refused = prescriptionUploadError({ role, userId: user.id, assignedDoctorId: compounder?.assigned_doctor_id }, appt);
        if (refused) {
            return { success: false, error: refused };
        }
        const { data: open } = await supabaseAdmin.rpc('visit_is_active', { p_status: appt.status, p_date: appt.appointment_date });
        if (!open) return { success: false, error: 'This visit is closed, so staff can no longer upload to it.' };

        const recordType = String(formData.get('recordType') || 'prescription');
        if (!['prescription', 'test_report', 'imaging', 'discharge_summary', 'other'].includes(recordType)) {
            return { success: false, error: 'Unknown document type' };
        }
        const completesVisit = recordType === 'prescription';
        if (completesVisit && !['in_consultation', 'prescription_pending'].includes(appt.status)) {
            return { success: false, error: 'A prescription can be uploaded once the consultation has started.' };
        }

        // 2. Upload file to Supabase storage
        const fileExt = file.name.split('.').pop() || 'pdf';
        const cleanName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
        const fileName = `${appt.patient_id}/${Date.now()}-prescription-${cleanName}`;
        const buffer = Buffer.from(await file.arrayBuffer());

        const { error: storageErr } = await supabaseAdmin.storage
            .from('medical_documents')
            .upload(fileName, buffer, {
                contentType: file.type || 'application/pdf',
                upsert: false
            });

        if (storageErr) {
            return { success: false, error: `Storage upload failed: ${storageErr.message}` };
        }

        // 3. Create medical_records entry
        const doctorName = (appt.doctor as any)?.full_name || 'Consultant';
        const typeName = recordType.replace('_', ' ').replace(/^./, (c) => c.toUpperCase());
        const docTitle = notes.trim()
            ? (notes.length > 60 ? `${notes.slice(0, 60)}...` : notes)
            : `${typeName} - Dr. ${doctorName} (${appt.appointment_date})`;

        const { data: record, error: recordErr } = await supabaseAdmin
            .from('medical_records')
            .insert({
                patient_id: appt.patient_id,
                doctor_id: appt.doctor_id,
                appointment_id: appt.id,
                uploaded_by: user.id,
                record_type: recordType,
                title: docTitle,
                description: notes.trim() || `${typeName} uploaded for Serial #${appt.serial_no}`,
                file_path: fileName,
                document_date: appt.appointment_date,
                file_size: file.size,
                file_type: file.type || 'application/pdf'
            })
            .select()
            .single();

        if (recordErr || !record) {
            return { success: false, error: `Failed to save record metadata: ${recordErr?.message}` };
        }
        after(() => processRecord(record.id));

        // 4. A prescription closes the visit (and with it, staff access)
        if (completesVisit) {
            const { error: rpcErr } = await supabaseAdmin.rpc('complete_prescription_upload', {
                p_appointment_id: appt.id,
                p_record_id: record.id
            });
            if (rpcErr) {
                return { success: false, error: `Failed to finalize appointment: ${rpcErr.message}` };
            }
        }

        // 5. Revalidate paths
        revalidatePath('/compounder');
        revalidatePath('/compounder/bookings');
        revalidatePath('/doctor/appointments');
        revalidatePath('/patient/records');
        revalidatePath('/patient/appointments');
        revalidatePath('/patient/dashboard');

        return {
            success: true,
            recordId: record.id,
            message: completesVisit
                ? `Prescription uploaded. Serial #${appt.serial_no} is now marked Complete.`
                : `${typeName} uploaded for Serial #${appt.serial_no}.`
        };
    } catch (err: any) {
        return { success: false, error: err.message || 'Prescription upload failed' };
    }
}

const NO_VIEW = 'Compounders can upload documents but cannot view them.';
const VISIT_OVER = 'Records are visible only while the patient has an active appointment with you.';

/** Why this staff member may not read the patient's documents, or null. */
async function viewRefusal(userId: string, role: string, patientId?: string | null) {
    if (role === 'compounder') return NO_VIEW;
    if (role === 'admin') return null;
    const { data } = await supabaseAdmin.rpc('doctor_active_patient', { p_doctor: userId, p_patient: patientId });
    return data ? null : VISIT_OVER;
}

export async function getAppointmentDocuments(appointmentId: string) {
    const { user, role } = await requireRole(['compounder', 'doctor', 'admin']);
    if (!appointmentId) return { success: false, error: 'Appointment ID required', documents: [] };

    const { data: appt } = await supabaseAdmin.from('appointments').select('patient_id').eq('id', appointmentId).single();
    const refused = await viewRefusal(user.id, role, appt?.patient_id);
    if (refused) return { success: false, error: refused, documents: [] };

    const { data, error } = await supabaseAdmin
        .from('medical_records')
        .select('id, title, description, record_type, file_path, file_size, file_type, created_at, document_date')
        .eq('appointment_id', appointmentId)
        .eq('is_deleted', false)
        .order('created_at', { ascending: false });
    if (error) return { success: false, error: error.message, documents: [] };
    return { success: true, documents: data || [] };
}

async function signedUrl(filePath: string, options?: { download: string | boolean }) {
    const { user, role } = await requireRole(['compounder', 'doctor', 'admin']);
    if (!filePath) return { success: false, error: 'File path required' };

    const { data: record } = await supabaseAdmin.from('medical_records').select('patient_id').eq('file_path', filePath).maybeSingle();
    if (!record) return { success: false, error: 'Document not found' };
    const refused = await viewRefusal(user.id, role, record.patient_id);
    if (refused) return { success: false, error: refused };

    const { data, error } = await supabaseAdmin.storage.from('medical_documents').createSignedUrl(filePath, 3600, options);
    if (error || !data?.signedUrl) return { success: false, error: error?.message || 'Failed to generate access URL' };
    return { success: true, url: data.signedUrl };
}

export async function getDocumentSignedUrl(filePath: string) {
    return signedUrl(filePath);
}

export async function getDocumentDownloadUrl(filePath: string, fileName?: string) {
    return signedUrl(filePath, { download: fileName ? fileName.replace(/[^a-zA-Z0-9._-]/g, '_') : true });
}

import { compounderEnterFollowUp } from '@/lib/lab/followUpActions';

export async function enterFollowUpWithReport(appointmentId: string) {
    return compounderEnterFollowUp(appointmentId);
}

// ──── CHAMBER SESSION ACTIONS ────

export async function startChamberSession(scheduledStart?: string, delayReason?: string, delayMinutes?: number) {
    const { user } = await requireRole(['compounder']);
    const badDelay = delayError(delayMinutes ?? 0);
    if (badDelay) return { success: false, error: badDelay };
    const supabase = await createClient();
    const { data: compounder } = await supabase
        .from('compounders')
        .select('assigned_doctor_id')
        .eq('id', user.id)
        .single();

    if (!compounder?.assigned_doctor_id) {
        return { success: false, error: 'No doctor assigned to this compounder account.' };
    }

    await closeEarlierDays(supabase, compounder.assigned_doctor_id);
    const { error } = await supabase.rpc('start_doctor_session', {
        p_doctor_id: compounder.assigned_doctor_id,
        p_scheduled_start: scheduledStart || null,
        p_delay_reason: delayReason || null,
        p_delay_minutes: delayMinutes ?? null
    });

    if (error) return { success: false, error: friendlyError(error.message) };
    revalidatePath('/compounder');
    return { success: true };
}

export async function recordChamberDelay(delayMinutes: number, reason: string) {
    const { user } = await requireRole(['compounder']);
    const badDelay = delayError(delayMinutes);
    if (badDelay) return { success: false, error: badDelay };
    const supabase = await createClient();
    const { data: compounder } = await supabase
        .from('compounders')
        .select('assigned_doctor_id')
        .eq('id', user.id)
        .single();

    if (!compounder?.assigned_doctor_id) {
        return { success: false, error: 'No doctor assigned.' };
    }

    const { error } = await supabase.rpc('record_doctor_delay', {
        p_doctor_id: compounder.assigned_doctor_id,
        p_delay_minutes: delayMinutes,
        p_reason: reason || 'Emergency / Routine Delay'
    });

    if (error) return { success: false, error: friendlyError(error.message) };
    revalidatePath('/compounder');
    return { success: true };
}

export async function pauseChamberSession(reason: string) {
    const { user } = await requireRole(['compounder']);
    const supabase = await createClient();
    const { data: compounder } = await supabase
        .from('compounders')
        .select('assigned_doctor_id')
        .eq('id', user.id)
        .single();

    if (!compounder?.assigned_doctor_id) return { success: false, error: 'No doctor assigned.' };

    await closeEarlierDays(supabase, compounder.assigned_doctor_id);
    const { error } = await supabase.rpc('pause_doctor_session', {
        p_doctor_id: compounder.assigned_doctor_id,
        p_reason: reason || 'Break'
    });

    if (error) return { success: false, error: friendlyError(error.message) };
    revalidatePath('/compounder');
    return { success: true };
}

export async function resumeChamberSession() {
    const { user } = await requireRole(['compounder']);
    const supabase = await createClient();
    const { data: compounder } = await supabase
        .from('compounders')
        .select('assigned_doctor_id')
        .eq('id', user.id)
        .single();

    if (!compounder?.assigned_doctor_id) return { success: false, error: 'No doctor assigned.' };

    await closeEarlierDays(supabase, compounder.assigned_doctor_id);
    const { error } = await supabase.rpc('resume_doctor_session', {
        p_doctor_id: compounder.assigned_doctor_id
    });

    if (error) return { success: false, error: friendlyError(error.message) };
    revalidatePath('/compounder');
    return { success: true };
}

export async function endChamberSession() {
    const { user } = await requireRole(['compounder']);
    const supabase = await createClient();
    const { data: compounder } = await supabase
        .from('compounders')
        .select('assigned_doctor_id')
        .eq('id', user.id)
        .single();

    if (!compounder?.assigned_doctor_id) return { success: false, error: 'No doctor assigned.' };

    await closeEarlierDays(supabase, compounder.assigned_doctor_id);
    const { error } = await supabase.rpc('end_doctor_session', {
        p_doctor_id: compounder.assigned_doctor_id
    });

    if (error) return { success: false, error: friendlyError(error.message) };
    revalidatePath('/compounder');
    return { success: true };
}

export async function lookupPatient(query: string) {
    const { user } = await requireRole(['compounder']);
    const supabase = await createClient();
    
    // Normalize the query
    const normalized = normalizePhoneNumber(query.trim());
    
    const { data, error } = await supabase.rpc('lookup_patient_for_walk_in', { p_query: normalized });
    if (error) return { success: false, error: friendlyError(error.message), patients: [] };
    return { success: true, patients: data || [] };
}

export async function createWalkInAppointment(
    patientId: string,
    visitType: string,
    isPriority: boolean,
    priorityReason: string,
    idempotencyKey: string
) {
    const { user } = await requireRole(['compounder']);
    const supabase = await createClient();
    
    // Check for existing active appointment first (client-friendly message)
    const { data: appointmentId, error } = await supabase.rpc('create_walk_in_appointment', {
        p_patient_id: patientId,
        p_visit_type: visitType,
        p_is_priority: isPriority,
        p_priority_reason: priorityReason || '',
        p_idempotency_key: idempotencyKey
    });
    
    if (error) return { success: false, error: friendlyError(error.message) };
    
    // Fetch the created appointment to get serial number
    const { data: appt } = await supabase
        .from('appointments')
        .select('serial_no, appointment_date, start_time')
        .eq('id', appointmentId)
        .single();
    
    revalidatePath('/compounder');
    return { success: true, appointmentId, serialNo: appt?.serial_no };
}

export async function registerNewPatient(
    fullName: string,
    mobile: string,
    gender: string,
    title: string
) {
    const { user } = await requireRole(['compounder']);
    
    const normalizedMobile = normalizePhoneNumber(mobile.trim());
    
    if (!/^\+8801[3-9]\d{8}$/.test(normalizedMobile)) {
        return { success: false, error: 'Please enter a valid Bangladeshi mobile number starting with +8801' };
    }
    
    // Check if mobile already exists
    const { data: existing } = await supabaseAdmin
        .from('patients')
        .select('id, full_name, uhid')
        .eq('mobile_no', normalizedMobile)
        .limit(1);
    
    if (existing && existing.length > 0) {
        return { 
            success: false, 
            error: `A patient with this mobile number already exists (${existing[0].full_name}, UHID: ${existing[0].uhid}). Please use the lookup to find them.` 
        };
    }
    
    // Generate UHID
    const { data: lastPatient } = await supabaseAdmin
        .from('patients')
        .select('uhid')
        .order('created_at', { ascending: false })
        .limit(1);
    
    const lastNum = lastPatient?.[0]?.uhid ? parseInt(lastPatient[0].uhid.replace(/[^0-9]/g, '')) : 0;
    const newUhid = `UHID-${String(lastNum + 1).padStart(6, '0')}`;
    
    // Generate PIN (6-digit)
    const pin = String(Math.floor(100000 + Math.random() * 900000));
    
    // Create auth user
    const email = `patient_${Date.now()}@clinic.local`;
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email,
        password: pin,
        email_confirm: true,
        user_metadata: { full_name: fullName }
    });
    
    if (authError) return { success: false, error: 'Failed to create patient account: ' + authError.message };
    
    // Create users record
    await supabaseAdmin.from('users').upsert({
        id: authData.user.id,
        email,
        full_name: fullName,
        role: 'patient'
    });
    
    // Create patient record
    const { data: newPatient, error: patientError } = await supabaseAdmin
        .from('patients')
        .insert({
            auth_user_id: authData.user.id,
            full_name: fullName,
            mobile_no: normalizedMobile,
            gender,
            title,
            uhid: newUhid,
            email // sign-in by UHID or mobile looks the account up by this
        })
        .select('id, uhid')
        .single();
    
    if (patientError) return { success: false, error: 'Failed to create patient record: ' + patientError.message };
    
    // Return the UHID and PIN - the PIN is returned ONCE and never stored in plaintext
    return { 
        success: true, 
        patientId: newPatient.id, 
        uhid: newPatient.uhid, 
        pin,
        email
    };
}

// ──── HELPERS ────

function normalizePhoneNumber(input: string): string {
    // Remove spaces, dashes
    let cleaned = input.replace(/[\s\-()]/g, '');
    
    if (cleaned.startsWith('880') && cleaned.length === 13) {
        cleaned = '+' + cleaned;
    } else if (cleaned.startsWith('01') && cleaned.length === 11) {
        cleaned = '+88' + cleaned;
    }
    return cleaned;
}

function friendlyError(msg: string): string {
    if (msg.includes('Permission denied')) return 'You do not have permission to perform this action.';
    if (msg.includes('not scheduled')) return 'This appointment is not in the scheduled state.';
    if (msg.includes('not checked in')) return 'This appointment is not checked in.';
    if (msg.includes('Undo time window')) return 'The undo window (5 minutes) has expired.';
    if (msg.includes('Retract time window')) return 'The retract window (5 minutes) has expired.';
    if (msg.includes('Rate limit')) return 'Too many lookups. Please wait a few minutes.';
    if (msg.includes('already has an active')) return 'This patient already has an active appointment with this doctor today. Check in the existing booking instead.';
    if (msg.includes('Outside doctor working hours')) return 'This doctor is not currently working. Walk-ins can only be created during working hours.';
    if (msg.includes('Doctor is on leave')) return 'This doctor is on leave today.';
    if (msg.includes('not found or archived')) return 'Patient not found or has been archived.';
    if (msg.includes('no assigned doctor')) return 'You are not assigned to any doctor. Contact the admin.';
    if (msg.includes('Cannot retract online')) return 'Online bookings cannot be retracted. Only walk-ins can be retracted.';
    if (msg.includes('only the compounder')) return 'Only the person who performed this action can undo it.';
    if (msg.includes('Grace period')) return msg; // already friendly
    return msg;
}
