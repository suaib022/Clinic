import React from 'react';
import { createClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth/requireRole';
import { getQueueSnapshot, syncEstimates, type StaffSnapshot } from '@/lib/queue/server';
import { loadHealthData } from '@/lib/extraction/healthData';
import { listTestTypes } from '@/lib/lab/actions';
import ChamberClient from './ChamberClient';
import { loadCompletedVisits, type HistoryVisit } from '@/lib/records/patientHistory';
import PatientViewTracker from '@/components/PatientViewTracker';
import { todayDhaka } from '@/lib/format';

export const metadata = {
    title: 'Chamber Desk | Doctor Consultation',
    description: 'Active patient consultation chamber desk with complete electronic medical records, diagnostic test results, and live queue actions.'
};

export default async function DoctorChamberPage(props: {
    searchParams?: Promise<{ doctorId?: string }>;
}) {
    const { user, role } = await requireRole(['doctor', 'admin', 'compounder']);
    const supabase = await createClient();
    const searchParams = props.searchParams ? await props.searchParams : {};

    // Determine active doctor
    let doctorId = user.id;
    if (role !== 'doctor' && searchParams.doctorId) {
        doctorId = searchParams.doctorId;
    }

    const today = todayDhaka();

    // Doctor, live queue and the visit in progress load together.
    const [{ data: doctorUser }, snapshot, { data: activeAppt }, allTestTypes] = await Promise.all([
        supabase.from('users').select('id, full_name, email, role').eq('id', doctorId).single(),
        (async (): Promise<StaffSnapshot | null> => {
            try {
                const snap = await getQueueSnapshot(supabase, doctorId, today);
                await syncEstimates(supabase, snap);
                return snap;
            } catch (e) {
                console.error('Queue snapshot error in chamber page:', e);
                return null;
            }
        })(),
        supabase.from('appointments')
            .select('*, doctor:users!appointments_doctor_id_fkey(id, full_name)')
            .eq('doctor_id', doctorId).eq('appointment_date', today).eq('status', 'in_consultation')
            .order('consult_started_at', { ascending: false }).limit(1).maybeSingle(),
        listTestTypes(),
    ]);

    let patient: any = null;
    let records: any[] = [];
    let labOrders: any[] = [];
    let allVisits: any[] = [];
    let history: HistoryVisit[] = [];
    let health: any = { medications: [], notes: [], labs: [], insights: [] };

    if (activeAppt?.patient_id) {
        const patientId = activeAppt.patient_id;

        // The patient's profile, records, lab orders, visits and health data.
        const [{ data: p }, { data: recs }, { data: orders }, { data: visits }, healthData] = await Promise.all([
            supabase.from('patients').select('*').eq('id', patientId).single(),
            supabase.from('medical_records')
                .select('*, uploader:uploaded_by(role, full_name), doctor:users!medical_records_doctor_id_fkey(full_name)')
                .eq('patient_id', patientId).eq('is_deleted', false)
                .order('document_date', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }),
            supabase.from('lab_orders').select('*, test_type:lab_test_types(*)').eq('patient_id', patientId)
                .order('order_date', { ascending: false }).order('created_at', { ascending: false }),
            supabase.from('appointments').select('*, doctor:users!appointments_doctor_id_fkey(full_name)').eq('patient_id', patientId)
                .order('appointment_date', { ascending: false }).order('serial_no', { ascending: false }),
            loadHealthData(supabase, [patientId]),
        ]);
        patient = p;
        records = recs || [];
        labOrders = orders || [];
        allVisits = visits || [];
        health = healthData;

        // Other doctors' visits need the service role, so check this viewer first.
        const { data: mayView } = role === 'doctor'
            ? await supabase.rpc('doctor_active_patient', { p_doctor: user.id, p_patient: patientId })
            : { data: role === 'admin' };
        if (mayView) history = await loadCompletedVisits(patientId);
    }

    return (
        <main className="main pt-5" style={{ backgroundColor: '#F5F9FC' }}>
            <div className="d-flex align-items-stretch" style={{ minHeight: 'calc(100vh - 100px)' }}>
                <div className="flex-grow-1 p-3 p-md-4" style={{ minWidth: 0 }}>
                    {patient && <PatientViewTracker patientId={patient.id} />}
                    <ChamberClient
                        history={history}
                        doctorId={doctorId}
                        doctorName={doctorUser?.full_name || 'Attending Doctor'}
                        activeAppt={activeAppt}
                        patient={patient}
                        records={records}
                        labOrders={labOrders}
                        allVisits={allVisits}
                        health={health}
                        snapshot={snapshot}
                        allTestTypes={allTestTypes}
                    />
                </div>
            </div>
        </main>
    );
}
