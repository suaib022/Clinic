'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ClearFilters } from '@/components/AutoFilterForm';

export interface AccessEntry {
    id: string;
    patient_id: string;
    role: string;
    action: string;
    access_type: string;
    accessor_label: string | null;
    details: { record_type?: string; title?: string } | null;
    created_at: string;
    ended_at: string;
}

const TYPES: Record<string, { label: string; icon: string; color: string; bg: string }> = {
    profile_view: { label: 'Profile visit', icon: 'bi-eye', color: '#1B2978', bg: '#DDE6F7' },
    report_upload: { label: 'Report upload', icon: 'bi-file-earmark-arrow-up', color: '#047857', bg: '#d1fae5' },
    other: { label: 'Other access', icon: 'bi-shield-exclamation', color: '#b45309', bg: '#fef3c7' },
};

const when = (iso: string) => new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true,
}).format(Date.parse(iso));

const duration = (a: string, b: string) => {
    const s = Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 1000));
    return s < 60 ? `${s} sec` : `${Math.floor(s / 60)} min ${s % 60} sec`;
};

const nice = (value?: string) => (value ? value.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) : '');

export default function AccessLogClient({ patients, logs, openId }: { patients: { id: string; full_name: string }[]; logs: AccessEntry[]; openId?: string }) {
    const [member, setMember] = useState('');
    const [type, setType] = useState('');
    const [open, setOpen] = useState<AccessEntry | null>(null);

    // Set after mount: the dialog is portaled into document.body.
    useEffect(() => { setOpen(logs.find((l) => l.id === openId) || null); }, [logs, openId]);

    const name = (id: string) => patients.find((p) => p.id === id)?.full_name || 'Unknown';
    const shown = logs.filter((l) => (!member || l.patient_id === member) && (!type || l.access_type === type));
    const meta = (l: AccessEntry) => TYPES[l.access_type] || TYPES.other;

    const detailRows = (l: AccessEntry): [string, string][] => [
        ['Accessed by', l.accessor_label || 'Clinic staff'],
        ['Access type', meta(l).label],
        ['Family member', name(l.patient_id)],
        ...(l.access_type === 'report_upload'
            ? [['Report type', nice(l.details?.record_type)], ['Document title', l.details?.title || '—'], ['Uploaded at', when(l.created_at)]] as [string, string][]
            : l.access_type === 'profile_view'
                ? [['Entered at', when(l.created_at)], ['Left at', when(l.ended_at)], ['Time spent', duration(l.created_at, l.ended_at)]] as [string, string][]
                : [['What happened', l.action], ['Time', when(l.created_at)]] as [string, string][]),
    ];

    return (
        <div className="mx-auto" style={{ maxWidth: 960 }}>
            <h2 className="m-0" style={{ color: '#1B2978' }}>Access Log</h2>
            <p className="text-muted small mt-1 mb-4">Every time clinic staff open your profile or add a report. Times are Dhaka time. Select an entry for full details.</p>

            <div className="card border-0 shadow-sm mb-4">
                <div className="card-body row g-3 align-items-end">
                    <div className="col-md-4">
                        <label className="form-label small text-muted mb-1" htmlFor="al-member">Family member</label>
                        <select id="al-member" className="form-select form-select-sm" value={member} onChange={(e) => setMember(e.target.value)}>
                            <option value="">Everyone</option>
                            {patients.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                        </select>
                    </div>
                    <div className="col-md-4">
                        <label className="form-label small text-muted mb-1" htmlFor="al-type">Access type</label>
                        <select id="al-type" className="form-select form-select-sm" value={type} onChange={(e) => setType(e.target.value)}>
                            <option value="">All types</option>
                            {Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                        </select>
                    </div>
                    <div className="col-auto"><ClearFilters active={!!(member || type)} onClick={() => { setMember(''); setType(''); }} /></div>
                </div>
            </div>

            {shown.length === 0 && (
                <div className="card border-0 shadow-sm text-center text-muted py-5">
                    <i className="bi bi-shield-check fs-2 d-block mb-2" />
                    No staff access recorded.
                </div>
            )}

            <div className="d-flex flex-column gap-2">
                {shown.map((l) => (
                    <button key={l.id} type="button" onClick={() => setOpen(l)} className="card border-0 shadow-sm text-start p-3 d-flex flex-row align-items-center gap-3 w-100">
                        <span className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: 44, height: 44, background: meta(l).bg, color: meta(l).color }}>
                            <i className={`bi ${meta(l).icon} fs-5`} />
                        </span>
                        <span className="flex-grow-1" style={{ minWidth: 0 }}>
                            <span className="d-block fw-semibold text-dark">
                                {l.accessor_label || 'Clinic staff'}
                                {l.access_type === 'profile_view' ? ' viewed the profile' : l.access_type === 'report_upload' ? ` uploaded a ${nice(l.details?.record_type).toLowerCase() || 'document'}` : `: ${l.action}`}
                            </span>
                            <span className="d-block small text-muted">{name(l.patient_id)} · {when(l.created_at)}</span>
                        </span>
                        <span className="badge rounded-pill d-none d-sm-inline" style={{ background: meta(l).bg, color: meta(l).color }}>{meta(l).label}</span>
                        <i className="bi bi-chevron-right text-muted" />
                    </button>
                ))}
            </div>

            {open && createPortal(
                <div className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3" style={{ background: 'rgba(15,23,42,.55)', zIndex: 2000 }}
                    onClick={() => setOpen(null)} onKeyDown={(e) => e.key === 'Escape' && setOpen(null)}>
                    <div role="dialog" aria-modal="true" aria-label="Access details" className="card border-0 shadow-lg w-100" style={{ maxWidth: 460, background: '#fff' }} onClick={(e) => e.stopPropagation()}>
                        <div className="card-header bg-white d-flex justify-content-between align-items-center">
                            <h5 className="m-0" style={{ color: '#1B2978' }}>Access details</h5>
                            <button type="button" className="btn-close" aria-label="Close" autoFocus onClick={() => setOpen(null)} />
                        </div>
                        <dl className="card-body row g-2 m-0">
                            {detailRows(open).map(([k, v]) => (
                                <div className="col-12 d-flex justify-content-between gap-3 border-bottom pb-2" key={k}>
                                    <dt className="text-muted fw-normal small">{k}</dt>
                                    <dd className="m-0 fw-semibold text-end">{v}</dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                </div>,
                document.body,
            )}
        </div>
    );
}
