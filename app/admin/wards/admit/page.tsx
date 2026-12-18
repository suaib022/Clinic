import React from 'react';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage } from '@/components/admin/ui';
import { ilikeTerm } from '@/lib/admin/listParams';
import { admitPatient } from '../actions';

export const metadata = { title: 'Admit patient | Oushodh Clinic' };
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f-]{36}$/i;

export default async function AdmitPage(props: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { role } = await requireRole(['admin', 'compounder', 'doctor']);
  const sp = await props.searchParams;
  const bedId = UUID.test(sp.bed ?? '') ? sp.bed! : '';
  const erId = UUID.test(sp.er ?? '') ? sp.er! : '';
  const q = (sp.q ?? '').trim().slice(0, 60);

  const [{ data: wards }, { data: beds }, { data: doctors }, er] = await Promise.all([
    supabaseAdmin.from('wards').select('id, name').order('sort_order').order('name'),
    supabaseAdmin.from('beds').select('id, ward_id, label, daily_rate').in('status', ['available', 'reserved']).order('label'),
    supabaseAdmin.from('users').select('id, full_name').eq('role', 'doctor').order('full_name').limit(1000),
    erId ? supabaseAdmin.from('emergency_cases').select('id, patient_name, patient_id, complaint, triage').eq('id', erId).is('closed_at', null).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const erCase = er.data as { id: string; patient_name: string; patient_id: string | null; complaint: string; triage: string } | null;
  if (erId && !erCase) return <AdminPage title="Emergency case unavailable"><a href="/admin/emergency">Return to emergency</a></AdminPage>;
  let patients: { id: string; uhid: string; full_name: string; mobile_no: string | null; gender: string | null }[] = [];
  if (q.length >= 2) {
    const t = ilikeTerm(q);
    const { data } = await supabaseAdmin.from('patients').select('id, uhid, full_name, mobile_no, gender')
      .or(`full_name.ilike.${t},uhid.ilike.${t},mobile_no.ilike.${t}`).order('full_name').limit(12);
    patients = data ?? [];
  }
  const wardName = new Map((wards ?? []).map((w) => [w.id, w.name]));
  const keep = (extra: Record<string, string>) => new URLSearchParams({ ...(bedId ? { bed: bedId } : {}), ...(erId ? { er: erId } : {}), ...extra }).toString();

  return (
    <AdminPage title="Admit a patient" subtitle="Choose the bed, find the patient by name, UHID or phone, and record the reason for admission.">
      <section className="admin-card p-4 ipd-admit">
        {erCase && (
          <div className="ipd-er-banner"><span className={`ipd-triage is-${erCase.triage}`}>{erCase.triage}</span> From emergency: <b>{erCase.patient_name}</b> · {erCase.complaint}</div>
        )}

        {!erCase?.patient_id && <form method="get" action="/admin/wards/admit" className="ipd-search">
          {bedId && <input type="hidden" name="bed" value={bedId} />}
          {erId && <input type="hidden" name="er" value={erId} />}
          <label className="form-label fw-semibold">1. Find a registered patient</label>
          <div className="d-flex gap-2">
            <input name="q" defaultValue={q} placeholder="Name, UHID or mobile number" className="admin-select flex-grow-1" />
            <button className="btn admin-btn-ghost" type="submit"><i className="bi bi-search" /> Search</button>
          </div>
        </form>}

        <form action={admitPatient} className="mt-3">
          {erId && <input type="hidden" name="emergency_id" value={erId} />}
          {!erCase?.patient_id && q.length >= 2 && (
            <div className="ipd-results">
              {patients.length ? patients.map((p, i) => (
                <label key={p.id} className="ipd-result">
                  <input type="radio" name="patient_id" value={p.id} defaultChecked={i === 0 && patients.length === 1} />
                  <span><b>{p.full_name}</b><small>{p.uhid} · {p.mobile_no ?? 'no phone'}{p.gender ? ` · ${p.gender}` : ''}</small></span>
                </label>
              )) : <p className="text-muted mb-0">No patient matches “{q}”. Type the name below to admit without a registration{role === 'admin' && <>, or <a href="/admin/patients/new">register the patient</a> first</>}.</p>}
              {patients.length > 0 && <a className="small" href={`/admin/wards/admit?${keep({})}`}>Clear search</a>}
            </div>
          )}

          {!erCase?.patient_id && <><label className="form-label fw-semibold mt-3">…or patient name (not registered yet)</label>
          <input name="patient_name" defaultValue={erCase && !erCase.patient_id ? erCase.patient_name : ''} maxLength={120} placeholder="Full name" className="admin-select w-100" /></>}
          {erCase?.patient_id && <input type="hidden" name="patient_id" value={erCase.patient_id} />}

          <div className="ipd-grid-form mt-3">
            <div>
              <label className="form-label fw-semibold">2. Bed</label>
              <select name="bed_id" required defaultValue={bedId} className="admin-select w-100">
                <option value="" disabled>Choose a free bed</option>
                {(beds ?? []).map((b) => <option key={b.id} value={b.id}>{wardName.get(b.ward_id)} · {b.label} · ৳{Number(b.daily_rate).toLocaleString('en-IN')}/day</option>)}
              </select>
              {!beds?.length && <small className="text-danger">No free beds. Discharge a patient or mark a cleaned bed as free.</small>}
            </div>
            <div>
              <label className="form-label fw-semibold">3. Attending doctor</label>
              <select name="doctor_id" defaultValue="" className="admin-select w-100">
                <option value="">Not assigned yet</option>
                {(doctors ?? []).map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label fw-semibold">Admitted from</label>
              <select name="source" defaultValue={erCase ? 'emergency' : 'opd'} className="admin-select w-100">
                <option value="opd">Outpatient (OPD)</option>
                <option value="emergency">Emergency</option>
                <option value="referral">Referral</option>
                <option value="direct">Direct admission</option>
              </select>
            </div>
          </div>
          <label className="form-label fw-semibold mt-3">4. Reason for admission</label>
          <textarea name="reason" maxLength={500} rows={2} defaultValue={erCase?.complaint ?? ''} placeholder="e.g. Dengue with warning signs, for IV fluid and monitoring" className="admin-select w-100" />
          <div className="d-flex gap-2 mt-3">
            <button className="btn admin-btn-primary" type="submit"><i className="bi bi-check2" /> Admit patient</button>
            <a className="btn admin-btn-ghost" href={erId ? '/admin/emergency' : '/admin/wards'}>Cancel</a>
          </div>
        </form>
      </section>
    </AdminPage>
  );
}
