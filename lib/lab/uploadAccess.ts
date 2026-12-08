'use server';

import { after } from 'next/server';
import { requireRole } from '@/lib/auth/requireRole';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { processRecord } from '@/lib/extraction/processRecord';

export interface OpenUpload {
    patientId: string;
    name: string;
    uhid: string | null;
}

const isOpen = async (patientId: string) => !!(await supabaseAdmin.rpc('lab_upload_open', { p_patient: patientId })).data;

/** Patients whose test was reported but whom the lab may still upload for. Names only, never their documents. */
export async function listOpenUploads(): Promise<OpenUpload[]> {
    await requireRole(['technician', 'admin']);
    const since = new Date(Date.now() - 30 * 86400000).toISOString();
    const { data } = await supabaseAdmin
        .from('lab_orders')
        .select('patient_id, patient:patients(full_name, uhid)')
        .eq('status', 'report_ready')
        .gte('report_ready_at', since)
        .order('report_ready_at', { ascending: false })
        .limit(100);
    const patients = new Map((data || []).map((o: any) => [o.patient_id, { patientId: o.patient_id, name: o.patient?.full_name || 'Patient', uhid: o.patient?.uhid ?? null }]));
    const open = await Promise.all([...patients.keys()].map(isOpen));
    return [...patients.values()].filter((_, i) => open[i]);
}

/** A reported test notifies compounders from the database; an extra report has no test, so tell them here. */
async function notifyCompounders(patientId: string, recordId: string, title: string) {
    const [{ data: visits }, { data: patient }] = await Promise.all([
        supabaseAdmin.from('appointments').select('doctor_id').eq('patient_id', patientId)
            .in('status', ['scheduled', 'checked_in', 'in_consultation', 'prescription_pending', 'hold']),
        supabaseAdmin.from('patients').select('full_name').eq('id', patientId).single(),
    ]);
    const { data: links } = await supabaseAdmin.from('compounder_doctors').select('compounder_id')
        .in('doctor_id', (visits || []).map((v) => v.doctor_id));
    const { error } = await supabaseAdmin.from('notifications').upsert(
        [...new Set((links || []).map((l) => l.compounder_id))].map((user_id) => ({
            user_id, patient_id: patientId, type: 'lab_report_ready', title: 'Lab report uploaded',
            body: `${title} was uploaded for ${patient?.full_name ?? 'a patient'}.`.slice(0, 500),
            link: '/compounder/bookings', dedupe_key: `lab_extra:${recordId}`,
        })),
        { onConflict: 'user_id,dedupe_key', ignoreDuplicates: true },
    );
    if (error) console.error('[uploadExtraReport] compounder notification', error.message);
}

export async function uploadExtraReport(formData: FormData): Promise<{ ok: boolean; message: string }> {
    const { user } = await requireRole(['technician', 'admin']);
    const patientId = String(formData.get('patientId') || '');
    const title = String(formData.get('title') || '').trim().slice(0, 120);
    const file = formData.get('file') as File | null;
    if (!file || !file.size || !title) return { ok: false, message: 'Choose a file and give the report a title.' };
    if (file.size > 10 * 1024 * 1024 || !/^(application\/pdf|image\/(jpeg|png|webp))$/.test(file.type)) {
        return { ok: false, message: 'Upload a PDF or image up to 10 MB.' };
    }
    if (!(await isOpen(patientId))) return { ok: false, message: 'Your upload access for this patient has ended.' };

    const filePath = `lab-reports/${patientId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${file.name.split('.').pop()}`;
    const { error: storageError } = await supabaseAdmin.storage.from('medical_documents')
        .upload(filePath, Buffer.from(await file.arrayBuffer()), { contentType: file.type });
    if (storageError) return { ok: false, message: storageError.message };

    const { data: record, error } = await supabaseAdmin.from('medical_records').insert({
        patient_id: patientId, uploaded_by: user.id, record_type: 'test_report', title,
        file_path: filePath, file_size: file.size, file_type: file.type,
    }).select('id').single();
    if (error) {
        await supabaseAdmin.storage.from('medical_documents').remove([filePath]);
        return { ok: false, message: error.message };
    }
    await notifyCompounders(patientId, record.id, title);
    after(() => processRecord(record.id));
    return { ok: true, message: 'Report uploaded.' };
}

/** "All reports uploaded": gives up access until the patient books again or has a new test. */
export async function closeLabAccess(patientId: string): Promise<{ ok: boolean; message: string }> {
    const { user } = await requireRole(['technician', 'admin']);
    const { count } = await supabaseAdmin.from('lab_orders').select('id', { count: 'exact', head: true })
        .eq('patient_id', patientId).in('status', ['ordered', 'queued', 'collected']);
    if (count) return { ok: false, message: `${count} test(s) for this patient are not reported yet.` };
    const { error } = await supabaseAdmin.from('lab_access_closures')
        .upsert({ patient_id: patientId, closed_by: user.id, closed_at: new Date().toISOString() });
    return error ? { ok: false, message: error.message } : { ok: true, message: 'Done. Your upload access for this patient has ended.' };
}
