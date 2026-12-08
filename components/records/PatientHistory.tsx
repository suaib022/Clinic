'use client';

import { format, parseISO } from 'date-fns';
import type { HistoryVisit } from '@/lib/records/patientHistory';

interface HistoryRecord {
    id: string;
    appointment_id: string | null;
    record_type: string;
    title: string;
    file_path: string;
    document_date: string | null;
    created_at: string;
}

const words = (v?: string | null) => (v || '').replace(/_/g, ' ');
const doctorName = (n?: string) => (!n ? 'Clinic doctor' : /\bdr\b/i.test(n) ? n : `Dr. ${n}`);
const day = (v: string) => format(parseISO(v), 'd MMM yyyy');

/** Completed visits, newest first, each with the reports filed under it. */
export default function PatientHistory({ visits, records, onView }: { visits: HistoryVisit[]; records: HistoryRecord[]; onView: (record: HistoryRecord) => void }) {
    const visitIds = new Set(visits.map((v) => v.id));
    const other = records.filter((r) => !r.appointment_id || !visitIds.has(r.appointment_id));

    const files = (list: HistoryRecord[]) => (
        <ul className="list-unstyled m-0 d-flex flex-column gap-2">
            {list.map((r) => (
                <li key={r.id} className="d-flex align-items-center gap-2 border rounded-3 px-3 py-2">
                    <i className="bi bi-file-earmark-medical text-primary" />
                    <span className="flex-grow-1" style={{ minWidth: 0 }}>
                        <span className="d-block fw-semibold text-truncate">{r.title}</span>
                        <span className="d-block small text-muted text-capitalize">{words(r.record_type)} · {day(r.document_date || r.created_at)}</span>
                    </span>
                    <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => onView(r)}>View</button>
                </li>
            ))}
        </ul>
    );

    const card = (key: string, title: string, subtitle: string, list: HistoryRecord[]) => (
        <div className="card border-0 shadow-sm rounded-4" key={key}>
            <div className="card-body">
                <div className="d-flex flex-wrap justify-content-between align-items-baseline gap-2 mb-2">
                    <h6 className="fw-bold m-0" style={{ color: '#1B2978' }}>{title}</h6>
                    <span className="small text-muted">{subtitle}</span>
                </div>
                {list.length ? files(list) : <p className="small text-muted m-0">No reports uploaded for this visit.</p>}
            </div>
        </div>
    );

    if (!visits.length && !other.length) return <div className="card border-0 shadow-sm text-center text-muted py-5">No completed visits or reports yet.</div>;

    return (
        <div className="d-flex flex-column gap-3">
            {visits.map((v) => card(
                v.id,
                `${day(v.appointment_date)} · ${doctorName(v.doctor?.full_name)}`,
                [v.serial_no ? `Serial #${v.serial_no}` : '', words(v.visit_type), words(v.visit_reason)].filter(Boolean).map((t) => t.replace(/^./, (c) => c.toUpperCase())).join(' · '),
                records.filter((r) => r.appointment_id === v.id),
            ))}
            {other.length > 0 && card('other', 'Other documents', 'Not filed under a completed visit', other)}
        </div>
    );
}
