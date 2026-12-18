import React from 'react';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage, StatCard, EmptyState } from '@/components/admin/ui';
import RefreshButton from '@/components/RefreshButton';
import { TRIAGE, TRIAGE_LABEL, TRIAGE_TARGET_MIN, ER_STATUS_LABEL, humanDuration, minutesSince, renderTime, type Triage } from '@/lib/ipd/constants';
import { registerArrival, updateCase } from './actions';

export const metadata = { title: 'Emergency | Oushodh Clinic' };
export const dynamic = 'force-dynamic';

type Case = {
  id: string; patient_name: string; age: number | null; sex: string | null; phone: string | null; complaint: string;
  triage: Triage; status: string; arrived_at: string; seen_at: string | null; closed_at: string | null; assigned_doctor_id: string | null;
};
const ORDER: Record<string, number> = { red: 0, orange: 1, yellow: 2, green: 3, blue: 4 };
const COLUMNS = [
  { key: 'waiting', title: 'Waiting to be seen', icon: 'bi-hourglass-split' },
  { key: 'in_treatment', title: 'In treatment', icon: 'bi-heart-pulse' },
  { key: 'observation', title: 'Observation', icon: 'bi-eye' },
] as const;

export default async function EmergencyPage() {
  await requireRole(['admin', 'compounder', 'doctor']);
  const since = new Date(renderTime() - 24 * 3600 * 1000).toISOString();
  const [{ data: open }, { data: closed }] = await Promise.all([
    supabaseAdmin.from('emergency_cases').select('*').in('status', ['waiting', 'in_treatment', 'observation']).order('arrived_at'),
    supabaseAdmin.from('emergency_cases').select('*').not('status', 'in', '(waiting,in_treatment,observation)').gte('closed_at', since).order('closed_at', { ascending: false }),
  ]);
  const cases = ((open ?? []) as Case[]).sort((a, b) => ORDER[a.triage] - ORDER[b.triage] || a.arrived_at.localeCompare(b.arrived_at));
  const docIds = [...new Set(cases.map((c) => c.assigned_doctor_id).filter(Boolean))] as string[];
  const { data: docs } = docIds.length ? await supabaseAdmin.from('users').select('id, full_name').in('id', docIds) : { data: [] };
  const docName = new Map((docs ?? []).map((d) => [d.id, d.full_name]));
  const now = renderTime();
  const waiting = cases.filter((c) => c.status === 'waiting');
  const overdue = waiting.filter((c) => minutesSince(c.arrived_at, now) > TRIAGE_TARGET_MIN[c.triage]);
  const seenToday = [...cases, ...((closed ?? []) as Case[])].filter((c) => c.seen_at && c.arrived_at >= since);
  const doorToDoctor = seenToday.length ? Math.round(seenToday.reduce((s, c) => s + (new Date(c.seen_at!).getTime() - new Date(c.arrived_at).getTime()) / 60000, 0) / seenToday.length) : null;

  return (
    <AdminPage
      title="Emergency Department"
      subtitle="Register arrivals, triage by colour, and move each patient from waiting to treatment, admission or discharge."
      actions={<><RefreshButton /><a className="btn admin-btn-ghost" href="/admin/wards"><i className="bi bi-hospital" /> Bed board</a></>}
    >
      <div className="admin-stat-grid">
        <StatCard label="Patients in emergency" value={cases.length} icon="bi-heart-pulse" tone="red" hint={`${cases.filter((c) => c.triage === 'red').length} red, ${cases.filter((c) => c.triage === 'orange').length} orange`} />
        <StatCard label="Waiting to be seen" value={waiting.length} icon="bi-hourglass-split" tone="amber" hint={overdue.length ? `${overdue.length} past target time` : 'All within target'} />
        <StatCard label="Door to doctor (24 h)" value={doorToDoctor === null ? '—' : `${doorToDoctor} min`} icon="bi-stopwatch" tone="blue" hint="Average arrival to first contact" />
        <StatCard label="Closed in 24 h" value={closed?.length ?? 0} icon="bi-check2-circle" tone="green" hint={`${(closed ?? []).filter((c) => c.status === 'admitted').length} admitted`} />
      </div>

      <section className="admin-card p-4 er-register">
        <h2 className="h5 mb-3"><i className="bi bi-person-plus" /> Register an arrival</h2>
        <form action={registerArrival} className="er-form">
          <input name="patient_name" maxLength={120} placeholder="Patient name (leave empty if unknown)" className="admin-select" />
          <input name="age" type="number" min={0} max={130} placeholder="Age" className="admin-select" />
          <select name="sex" className="admin-select" defaultValue=""><option value="">Sex</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option></select>
          <input name="phone" maxLength={20} placeholder="Phone (links to the patient record)" className="admin-select" />
          <input name="complaint" required minLength={2} maxLength={500} placeholder="Main complaint, e.g. chest pain 30 min, sweating" className="admin-select er-complaint" />
          <div className="er-triage-pick" role="radiogroup" aria-label="Triage colour">
            {TRIAGE.map((t) => (
              <label key={t} className={`ipd-triage is-${t}`} title={TRIAGE_LABEL[t]}>
                <input type="radio" name="triage" value={t} defaultChecked={t === 'yellow'} /> {t}
              </label>
            ))}
          </div>
          <button className="btn admin-btn-primary" type="submit">Register</button>
        </form>
        <p className="small text-muted mt-2 mb-0">Triage targets: red immediately, orange within 10 min, yellow 60 min, green 2 h, blue 4 h. Overdue patients are highlighted.</p>
      </section>

      <div className="er-board">
        {COLUMNS.map((col) => {
          const list = cases.filter((c) => c.status === col.key);
          return (
            <section key={col.key} className="er-col">
              <h3><i className={`bi ${col.icon}`} /> {col.title} <span>{list.length}</span></h3>
              {!list.length && <p className="er-empty">No patients</p>}
              {list.map((c) => {
                const waited = minutesSince(c.arrived_at, now);
                const late = c.status === 'waiting' && waited > TRIAGE_TARGET_MIN[c.triage];
                return (
                  <article key={c.id} className={`er-card is-${c.triage}${late ? ' is-late' : ''}`}>
                    <div className="er-card-top">
                      <span className={`ipd-triage is-${c.triage}`}>{c.triage}</span>
                      <span className="er-time">{late && <i className="bi bi-exclamation-triangle-fill" />} {humanDuration(waited)}</span>
                    </div>
                    <b className="er-name">{c.patient_name}{c.age !== null ? `, ${c.age}` : ''}{c.sex ? ` ${c.sex[0].toUpperCase()}` : ''}</b>
                    <p className="er-complaint-text">{c.complaint}</p>
                    {c.assigned_doctor_id && <small className="text-muted"><i className="bi bi-person-badge" /> {docName.get(c.assigned_doctor_id) ?? 'Doctor'}</small>}
                    <form action={updateCase} className="er-actions">
                      <input type="hidden" name="id" value={c.id} />
                      {c.status === 'waiting' && <button name="action" value="treat" className="btn btn-sm admin-btn-primary">Start treatment</button>}
                      {c.status !== 'observation' && c.status !== 'waiting' && <button name="action" value="observe" className="btn btn-sm admin-btn-ghost">Observe</button>}
                      <button name="action" value="admit" className="btn btn-sm admin-btn-ghost">Admit</button>
                      <button name="action" value="discharge" className="btn btn-sm admin-btn-ghost">Discharge</button>
                      <button name="action" value="refer" className="btn btn-sm admin-btn-ghost">Refer</button>
                    </form>
                    <form action={updateCase} className="er-retriage">
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="action" value="retriage" />
                      {TRIAGE.filter((t) => t !== c.triage).map((t) => <button key={t} name="triage" value={t} className={`ipd-triage is-${t} is-mini`} title={`Re-triage to ${t}`} aria-label={`Re-triage to ${t}`} />)}
                    </form>
                  </article>
                );
              })}
            </section>
          );
        })}
      </div>

      <section className="admin-card">
        <div className="p-3 border-bottom"><h2 className="h6 m-0">Closed in the last 24 hours</h2></div>
        {closed?.length ? (
          <table className="table align-middle admin-table m-0">
            <thead><tr><th>Patient</th><th>Triage</th><th>Complaint</th><th>Outcome</th><th className="text-end">Time in ED</th></tr></thead>
            <tbody>
              {(closed as Case[]).map((c) => (
                <tr key={c.id}>
                  <td className="fw-medium">{c.patient_name}</td>
                  <td><span className={`ipd-triage is-${c.triage}`}>{c.triage}</span></td>
                  <td className="text-muted">{c.complaint}</td>
                  <td>{ER_STATUS_LABEL[c.status] ?? c.status}</td>
                  <td className="text-end num">{c.closed_at ? humanDuration(Math.round((new Date(c.closed_at).getTime() - new Date(c.arrived_at).getTime()) / 60000)) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <EmptyState icon="bi-clipboard-check" title="No closed cases in the last 24 hours" />}
      </section>
    </AdminPage>
  );
}
