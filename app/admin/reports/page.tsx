import React from 'react';
import { AdminPage, StatCard, EmptyState } from '@/components/admin/ui';
import { GRAINS, Grain, bucketOf, bucketsBetween } from '@/lib/admin/periods';
import { RANGES, resolveRange } from '@/lib/admin/dateRange';
import { BarChart } from '@/components/admin/charts';
import PrintButton from '@/components/admin/PrintButton';
import { requireRole } from '@/lib/auth/requireRole';
import { createClient } from '@/lib/supabase/server';
import AutoFilterForm from '@/components/AutoFilterForm';
const ACCENT = '#1B2978';
// k-anonymity: groups with fewer patients than this are hidden so no individual can be singled out.
const MIN_PATIENTS = Math.max(1, Number(process.env.ANALYTICS_MIN_PATIENTS) || 3);
const TOP = 15;

type Diagnosis = { diagnosis: string; mentions: number; patients: number };
type Medicine = { medicine: string; prescriptions: number; patients: number };
type Lab = { analyte: string; unit: string | null; readings: number; abnormal_readings: number; high_readings: number; low_readings: number; patients: number; avg_value: number | null };
type Allergy = { allergy: string; patients: number };
type Status = { record_type: string; extraction_status: string; documents: number };

const cap = (s: string) => s.replace(/\b\w/g, c => c.toUpperCase());

function Bar({ value, max, color = ACCENT }: { value: number; max: number; color?: string }) {
    return (
        <div className="bg-light rounded" style={{ height: 8, minWidth: 80 }}>
            <div className="rounded" style={{ height: 8, width: `${max ? Math.max(4, (value / max) * 100) : 0}%`, backgroundColor: color }} />
        </div>
    );
}

function Section({ title, icon, children, empty }: { title: string; icon: string; children: React.ReactNode; empty: boolean }) {
    return (
        <div className="card border-0 shadow-sm rounded-3 p-3 h-100">
            <h6 className="fw-bold mb-3"><i className={`bi ${icon} me-2`} style={{ color: ACCENT }}></i>{title}</h6>
            {empty ? <p className="text-muted small mb-0">Not enough data yet.</p> : children}
        </div>
    );
}

export default async function AdminReportsPage(props: { searchParams: Promise<Record<string, string | undefined>> }) {
    await requireRole(['admin']);
    const sp = await props.searchParams;
    const range = resolveRange(sp.range || '30d', sp.dateFrom || '', sp.dateTo || '');
    const grain: Grain = (['day', 'week', 'month'] as const).includes(sp.grain as Grain) ? (sp.grain as Grain) : 'day';
    const supabase = await createClient();

    const [apptRes, patRes, payRes, docRes] = await Promise.all([
        supabase.from('appointments').select('appointment_date, status, doctor_id').gte('appointment_date', range.start).lte('appointment_date', range.end).limit(50000),
        supabase.from('patients').select('created_at').gte('created_at', `${range.start}T00:00:00+06:00`).lte('created_at', `${range.end}T23:59:59.999+06:00`).limit(50000),
        supabase.from('payments').select('amount, status, created_at').gte('created_at', `${range.start}T00:00:00+06:00`).lte('created_at', `${range.end}T23:59:59.999+06:00`).limit(50000),
        supabase.from('users').select('id, full_name').eq('role', 'doctor').limit(2000),
    ]);
    const apptRows = apptRes.data ?? [];
    const patRows = patRes.data ?? [];
    const payRows = payRes.data ?? [];
    const docName = new Map((docRes.data ?? []).map((d) => [d.id, d.full_name]));
    const buckets = bucketsBetween(range.start, range.end, grain);
    const count = (rows: string[]) => { const m = new Map<string, number>(buckets.map((b) => [b, 0])); rows.forEach((d) => m.has(d) && m.set(d, (m.get(d) ?? 0) + 1)); return buckets.map((b) => ({ label: b, value: m.get(b) ?? 0 })); };
    const apptSeries = count(apptRows.map((a) => bucketOf(a.appointment_date as string, grain)));
    const regSeries = count(patRows.map((p) => bucketOf(new Date(p.created_at as string).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' }), grain)));
    type Doc = { name: string; total: number; completed: number; cancelled: number; noShow: number };
    const perDoc = new Map<string, Doc>();
    for (const a of apptRows) {
        const k = a.doctor_id as string;
        const r = perDoc.get(k) ?? { name: docName.get(k) ?? 'Unassigned', total: 0, completed: 0, cancelled: 0, noShow: 0 };
        r.total++;
        if (a.status === 'completed') r.completed++;
        if (a.status === 'cancelled') r.cancelled++;
        if (a.status === 'no_show' || a.status === 'no-show') r.noShow++;
        perDoc.set(k, r);
    }
    const docRows = [...perDoc.values()].sort((a, b) => b.total - a.total);
    const outstanding = payRows.filter((p) => p.status === 'pending');
    const outstandingSum = outstanding.reduce((s, p) => s + Number(p.amount || 0), 0);
    const collected = payRows.filter((p) => p.status === 'completed').reduce((s, p) => s + Number(p.amount || 0), 0);
    const opError = apptRes.error || patRes.error || payRes.error;
  
    const [diag, meds, labs, allergies, status] = await Promise.all([
        supabase.from('analytics_diagnoses').select('diagnosis, mentions, patients').gte('patients', MIN_PATIENTS).order('patients', { ascending: false }).limit(TOP),
        supabase.from('analytics_medications').select('medicine, prescriptions, patients').gte('patients', MIN_PATIENTS).order('prescriptions', { ascending: false }).limit(TOP),
        supabase.from('analytics_lab_tests').select('analyte, unit, readings, abnormal_readings, high_readings, low_readings, patients, avg_value').gte('patients', MIN_PATIENTS).order('readings', { ascending: false }).limit(TOP),
        supabase.from('analytics_allergies').select('allergy, patients').gte('patients', MIN_PATIENTS).order('patients', { ascending: false }).limit(TOP),
        supabase.from('analytics_extraction_status').select('record_type, extraction_status, documents'),
    ]);

    const diagnoses = (diag.data || []) as Diagnosis[];
    const medicines = (meds.data || []) as Medicine[];
    const labTests = ((labs.data || []) as Lab[]).sort((a, b) => b.abnormal_readings / b.readings - a.abnormal_readings / a.readings);
    const allergyRows = (allergies.data || []) as Allergy[];
    const statusRows = (status.data || []) as Status[];
    const docs = (s: string) => statusRows.filter(r => r.extraction_status === s).reduce((n, r) => n + r.documents, 0);
    const queryError = [diag, meds, labs, allergies, status].find(r => r.error)?.error;

    return (
        <AdminPage
            title="Reports & analytics"
            subtitle={`${range.start} → ${range.end}`}
            actions={<>
                <a className="btn admin-btn-ghost" href={`/admin/reports/export?type=appointments&from=${range.start}&to=${range.end}`}><i className="bi bi-download me-1" />Appointments CSV</a>
                <a className="btn admin-btn-ghost" href={`/admin/reports/export?type=payments&from=${range.start}&to=${range.end}`}><i className="bi bi-download me-1" />Payments CSV</a>
                <PrintButton label="Print report" />
            </>}
        >
            {opError && <div className="alert alert-danger small">Could not load some reports: {opError.message}</div>}

            <AutoFilterForm className="admin-toolbar filter-bar mb-3" action="/admin/reports" active={range.key !== '30d'}>
                <select name="range" defaultValue={range.key} data-empty="30d" className="admin-select" aria-label="Date range">
                    {RANGES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
                <input type="date" name="dateFrom" defaultValue={range.key === 'custom' ? range.start : ''} className="admin-select" aria-label="From" />
                <input type="date" name="dateTo" defaultValue={range.key === 'custom' ? range.end : ''} className="admin-select" aria-label="To" />
                <select name="grain" defaultValue={grain} data-empty="day" className="admin-select" aria-label="Group by">
                    {GRAINS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
                </select>
            </AutoFilterForm>

            <div className="admin-stat-grid">
                <StatCard label="Appointments" value={apptRows.length} icon="bi-calendar-check" tone="blue" hint={`${GRAINS.find((g) => g.value === grain)?.label} view`} />
                <StatCard label="New patients" value={patRows.length} icon="bi-person-plus" tone="green" hint="Registered in range" />
                <StatCard label="Collected" value={`৳ ${collected.toLocaleString('en-US')}`} icon="bi-cash-stack" tone="violet" hint="Completed payments" />
                <StatCard label="Outstanding" value={`৳ ${outstandingSum.toLocaleString('en-US')}`} icon="bi-hourglass-split" tone="amber" hint={`${outstanding.length} pending payment(s)`} />
            </div>

            <div className="row g-4 mb-4">
                <div className="col-lg-6">
                    <section className="admin-card admin-card-pad h-100">
                        <div className="admin-card-head"><h2>Appointments</h2><span className="admin-muted">{GRAINS.find((g) => g.value === grain)?.label}</span></div>
                        <BarChart data={apptSeries} color="#3346B5" emptyText="No appointments in this range" />
                    </section>
                </div>
                <div className="col-lg-6">
                    <section className="admin-card admin-card-pad h-100">
                        <div className="admin-card-head"><h2>Patient registrations</h2><span className="admin-muted">{GRAINS.find((g) => g.value === grain)?.label}</span></div>
                        <BarChart data={regSeries} color="#E46BC9" emptyText="No registrations in this range" />
                    </section>
                </div>
            </div>

            <section className="admin-card mb-4">
                <div className="admin-card-head admin-card-pad pb-0"><h2>Doctor performance</h2><span className="admin-muted">Appointments in range</span></div>
                {docRows.length ? (
                    <div className="table-responsive admin-table-wrap mt-3">
                        <table className="table align-middle admin-table">
                            <thead><tr><th>Doctor</th><th className="text-end">Total</th><th className="text-end">Completed</th><th className="text-end">Cancelled</th><th className="text-end">No-show</th><th className="text-end">Completion</th></tr></thead>
                            <tbody>
                                {docRows.map((d) => (
                                    <tr key={d.name}>
                                        <td className="fw-medium">{d.name}</td>
                                        <td className="text-end num">{d.total}</td>
                                        <td className="text-end num">{d.completed}</td>
                                        <td className="text-end num">{d.cancelled}</td>
                                        <td className="text-end num">{d.noShow}</td>
                                        <td className="text-end num">{d.total ? Math.round((d.completed / d.total) * 100) : 0}%</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : <div className="p-3"><EmptyState icon="bi-bar-chart" title="No appointments in this range" /></div>}
            </section>

            <div className="admin-card-head mt-5 mb-3"><h2 className="admin-section-title m-0">Health insights</h2><span className="admin-muted">Anonymous hospital-wide totals</span></div>
            <p className="admin-muted small mb-3">Drawn from uploaded prescriptions and test reports. No patient is identifiable; groups with fewer than {MIN_PATIENTS} patients are hidden.</p>

                        {queryError && <div className="alert alert-danger small">Could not load analytics: {queryError.message}</div>}

                        <div className="row g-3 mb-4">
                            {[
                                { label: 'Documents read', value: docs('done'), icon: 'bi-check-circle' },
                                { label: 'In queue', value: docs('pending') + docs('processing'), icon: 'bi-hourglass-split' },
                                { label: 'Could not read', value: docs('failed'), icon: 'bi-exclamation-circle' },
                                { label: 'Lab tests tracked', value: labTests.length, icon: 'bi-graph-up' },
                            ].map(k => (
                                <div key={k.label} className="col-6 col-lg-3">
                                    <div className="card border-0 shadow-sm rounded-3 p-3 h-100">
                                        <div className="small text-muted"><i className={`bi ${k.icon} me-1`}></i>{k.label}</div>
                                        <div className="fs-3 fw-bold" style={{ color: ACCENT }}>{k.value}</div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="row g-4">
                            <div className="col-lg-6">
                                <Section title="Most Common Diagnoses" icon="bi-clipboard2-pulse" empty={!diagnoses.length}>
                                    <table className="table table-sm align-middle small mb-0">
                                        <thead><tr><th>Diagnosis</th><th className="text-end">Patients</th><th style={{ width: '35%' }}></th></tr></thead>
                                        <tbody>
                                            {diagnoses.map(d => (
                                                <tr key={d.diagnosis}><td>{cap(d.diagnosis)}</td><td className="text-end fw-semibold">{d.patients}</td><td><Bar value={d.patients} max={diagnoses[0].patients} /></td></tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </Section>
                            </div>

                            <div className="col-lg-6">
                                <Section title="Most Prescribed Medicines" icon="bi-capsule" empty={!medicines.length}>
                                    <table className="table table-sm align-middle small mb-0">
                                        <thead><tr><th>Medicine</th><th className="text-end">Prescriptions</th><th className="text-end">Patients</th><th style={{ width: '30%' }}></th></tr></thead>
                                        <tbody>
                                            {medicines.map(m => (
                                                <tr key={m.medicine}><td>{cap(m.medicine)}</td><td className="text-end fw-semibold">{m.prescriptions}</td><td className="text-end">{m.patients}</td><td><Bar value={m.prescriptions} max={medicines[0].prescriptions} /></td></tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </Section>
                            </div>

                            <div className="col-12">
                                <Section title="Lab Tests — Share of Abnormal Results" icon="bi-graph-up" empty={!labTests.length}>
                                    <div className="table-responsive">
                                        <table className="table table-sm align-middle small mb-0">
                                            <thead><tr><th>Test</th><th className="text-end">Readings</th><th className="text-end">Patients</th><th className="text-end">High</th><th className="text-end">Low</th><th className="text-end">Average</th><th className="text-end">Abnormal</th><th style={{ width: '20%' }}></th></tr></thead>
                                            <tbody>
                                                {labTests.map(l => {
                                                    const pct = Math.round((l.abnormal_readings / l.readings) * 100);
                                                    return (
                                                        <tr key={l.analyte}>
                                                            <td>{cap(l.analyte)}</td>
                                                            <td className="text-end">{l.readings}</td>
                                                            <td className="text-end">{l.patients}</td>
                                                            <td className="text-end">{l.high_readings}</td>
                                                            <td className="text-end">{l.low_readings}</td>
                                                            <td className="text-end">{l.avg_value ?? '—'} {l.unit || ''}</td>
                                                            <td className="text-end fw-semibold">{pct}%</td>
                                                            <td><Bar value={pct} max={100} color={pct >= 50 ? '#dc3545' : pct >= 25 ? '#fd7e14' : ACCENT} /></td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                </Section>
                            </div>

                            <div className="col-lg-6">
                                <Section title="Reported Allergies" icon="bi-exclamation-octagon" empty={!allergyRows.length}>
                                    <div className="d-flex flex-wrap gap-2">
                                        {allergyRows.map(a => (
                                            <span key={a.allergy} className="badge bg-danger-subtle text-danger-emphasis fw-normal px-3 py-2" style={{ fontSize: '13px' }}>
                                                {cap(a.allergy)} · {a.patients} patients
                                            </span>
                                        ))}
                                    </div>
                                </Section>
                            </div>
                        </div>
        </AdminPage>
    );
}
