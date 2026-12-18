import React from 'react';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage, StatCard, EmptyState } from '@/components/admin/ui';
import { WARD_KINDS, WARD_KIND_LABEL, DISCHARGE_LABEL, DISCHARGE_STATUSES, humanDuration, minutesSince, type WardKind } from '@/lib/ipd/constants';
import { createWard, loadStarterLayout, addBeds, setBedStatus, dischargePatient, transferPatient } from './actions';

export const metadata = { title: 'Wards and Beds | Oushodh Clinic' };
export const dynamic = 'force-dynamic';

type Bed = { id: string; ward_id: string; label: string; status: string; daily_rate: number };
type Adm = { id: string; bed_id: string | null; patient_name: string; admitted_at: string; reason: string | null; source: string; attending_doctor_id: string | null };

const STATUS_TEXT: Record<string, string> = { available: 'Free', occupied: 'Occupied', cleaning: 'Cleaning', maintenance: 'Maintenance', reserved: 'Reserved' };

export default async function WardsPage(props: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { role } = await requireRole(['admin', 'compounder', 'doctor']);
  const sp = await props.searchParams;
  const focus = sp.bed ?? '';
  const [{ data: wards }, { data: beds }, { data: adms }] = await Promise.all([
    supabaseAdmin.from('wards').select('id, name, kind, floor, sort_order').order('sort_order').order('name'),
    supabaseAdmin.from('beds').select('id, ward_id, label, status, daily_rate').order('label'),
    supabaseAdmin.from('admissions').select('id, bed_id, patient_name, admitted_at, reason, source, attending_doctor_id').eq('status', 'admitted'),
  ]);
  const doctorIds = [...new Set((adms ?? []).map((a) => a.attending_doctor_id).filter(Boolean))] as string[];
  const { data: docs } = doctorIds.length ? await supabaseAdmin.from('users').select('id, full_name').in('id', doctorIds) : { data: [] };
  const docName = new Map((docs ?? []).map((d) => [d.id, d.full_name]));
  const byBed = new Map<string, Adm>((adms ?? []).filter((a) => a.bed_id).map((a) => [a.bed_id!, a as Adm]));
  const all = (beds ?? []) as Bed[];
  const count = (s: string) => all.filter((b) => b.status === s).length;
  const occupied = count('occupied');
  const occupancy = all.length ? Math.round((occupied / all.length) * 100) : 0;
  const freeBeds = all.filter((b) => b.status === 'available' || b.status === 'reserved');
  const wardName = new Map((wards ?? []).map((w) => [w.id, w.name]));
  const isAdmin = role === 'admin';
  const focusBed = all.find((b) => b.id === focus);
  const focusAdm = focusBed ? byBed.get(focusBed.id) : undefined;

  return (
    <AdminPage
      title="Wards and Beds"
      subtitle="Live bed board for inpatients (IPD). Click a bed to admit, discharge, transfer or change its status."
      actions={<>
        <a className="btn admin-btn-ghost" href="/admin/wards/discharges"><i className="bi bi-receipt" /> Discharges & bills</a>
        <a className="btn admin-btn-ghost" href="/admin/emergency"><i className="bi bi-heart-pulse" /> Emergency</a>
        <a className="btn admin-btn-primary" href="/admin/wards/admit"><i className="bi bi-plus-lg" /> Admit patient</a>
      </>}
    >
      <div className="admin-stat-grid">
        <StatCard label="Total beds" value={all.length} icon="bi-hospital" tone="blue" hint={`${wards?.length ?? 0} wards`} />
        <StatCard label="Available now" value={count('available')} icon="bi-door-open" tone="green" hint={`${count('reserved')} reserved`} />
        <StatCard label="Occupied" value={occupied} icon="bi-person-fill" tone="violet" hint={`${occupancy}% occupancy`} />
        <StatCard label="Being cleaned / repair" value={count('cleaning') + count('maintenance')} icon="bi-stars" tone="amber" hint="Not yet ready" />
      </div>

      {focusBed && (
        <section className="admin-card ipd-focus" id="bed">
          <div className="ipd-focus-head">
            <div>
              <span className={`ipd-dot is-${focusBed.status}`} />
              <b>Bed {focusBed.label}</b> · {wardName.get(focusBed.ward_id)} · <span className="text-muted">৳{Number(focusBed.daily_rate).toLocaleString('en-IN')} per day</span>
            </div>
            <a href="/admin/wards" className="btn btn-sm admin-btn-ghost">Close</a>
          </div>
          {focusAdm ? (
            <div className="ipd-focus-body">
              <div className="ipd-patient">
                <h3>{focusAdm.patient_name}</h3>
                <p>Admitted {new Date(focusAdm.admitted_at).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'short' })} · {humanDuration(minutesSince(focusAdm.admitted_at))} ago · via {focusAdm.source.toUpperCase()}</p>
                {focusAdm.reason && <p><b>Reason:</b> {focusAdm.reason}</p>}
                {focusAdm.attending_doctor_id && <p><b>Attending:</b> {docName.get(focusAdm.attending_doctor_id) ?? '—'}</p>}
              </div>
              <form action={transferPatient} className="ipd-form">
                <input type="hidden" name="admission_id" value={focusAdm.id} />
                <label>Move to another bed</label>
                <select name="to_bed" className="admin-select" required defaultValue="">
                  <option value="" disabled>Choose a free bed</option>
                  {freeBeds.map((b) => <option key={b.id} value={b.id}>{wardName.get(b.ward_id)} · {b.label}</option>)}
                </select>
                <button className="btn admin-btn-ghost" type="submit">Transfer</button>
              </form>
              <form action={dischargePatient} className="ipd-form">
                <input type="hidden" name="admission_id" value={focusAdm.id} />
                <label>Discharge</label>
                <select name="status" className="admin-select" defaultValue="discharged">
                  {DISCHARGE_STATUSES.map((s) => <option key={s} value={s}>{DISCHARGE_LABEL[s]}</option>)}
                </select>
                <input name="note" className="admin-select" aria-label="Discharge note" placeholder="Discharge note (optional)" maxLength={1000} />
                <button className="btn admin-btn-primary" type="submit">Discharge</button>
              </form>
            </div>
          ) : (
            <div className="ipd-focus-body">
              {(focusBed.status === 'available' || focusBed.status === 'reserved') && (
                <a className="btn admin-btn-primary" href={`/admin/wards/admit?bed=${focusBed.id}`}><i className="bi bi-person-plus" /> Admit a patient to this bed</a>
              )}
              {role !== 'doctor' && focusBed.status !== 'occupied' && <form action={setBedStatus} className="ipd-form ipd-inline">
                <input type="hidden" name="bed_id" value={focusBed.id} />
                {(['available', 'reserved', 'cleaning', 'maintenance'] as const).filter((s) => s !== focusBed.status).map((s) => (
                  <button key={s} name="status" value={s} className="btn admin-btn-ghost" type="submit">Mark {STATUS_TEXT[s].toLowerCase()}</button>
                ))}
              </form>}
            </div>
          )}
        </section>
      )}

      {!wards?.length ? (
        <section className="admin-card p-4">
          <EmptyState icon="bi-hospital" title="No wards yet" text="Create your wards and beds once. Start from a typical 50-bed layout and rename anything later, or add wards one by one below." />
          {isAdmin && <form action={loadStarterLayout} className="text-center mb-3"><button className="btn admin-btn-primary" type="submit">Create starter layout (6 wards, 50 beds)</button></form>}
        </section>
      ) : (
        <div className="ipd-legend">
          {Object.entries(STATUS_TEXT).map(([k, v]) => <span key={k}><i className={`ipd-dot is-${k}`} />{v}</span>)}
        </div>
      )}

      {(wards ?? []).map((w) => {
        const wb = all.filter((b) => b.ward_id === w.id);
        const occ = wb.filter((b) => b.status === 'occupied').length;
        return (
          <section key={w.id} className="admin-card ipd-ward">
            <header>
              <div>
                <h2>{w.name}</h2>
                <span className="text-muted">{WARD_KIND_LABEL[w.kind as WardKind] ?? w.kind}{w.floor ? ` · ${w.floor}` : ''}</span>
              </div>
              <div className="ipd-ward-meta">
                <div className="ipd-meter" aria-label={`${occ} of ${wb.length} beds occupied`}><span style={{ width: `${wb.length ? (occ / wb.length) * 100 : 0}%` }} /></div>
                <b>{occ}/{wb.length}</b> occupied
                {isAdmin && (
                  <form action={addBeds} className="ipd-addbeds">
                    <input type="hidden" name="ward_id" value={w.id} />
                    <input type="number" name="count" min={1} max={50} defaultValue={1} className="admin-select" aria-label="Beds to add" />
                    <button className="btn btn-sm admin-btn-ghost" type="submit">Add beds</button>
                  </form>
                )}
              </div>
            </header>
            <div className="ipd-beds">
              {wb.map((b) => {
                const a = byBed.get(b.id);
                return (
                  <a key={b.id} href={`/admin/wards?bed=${b.id}#bed`} className={`ipd-bed is-${b.status}${b.id === focus ? ' is-focus' : ''}`}>
                    <span className="ipd-bed-label"><i className={`bi ${b.status === 'occupied' ? 'bi-person-fill' : b.status === 'cleaning' ? 'bi-stars' : b.status === 'maintenance' ? 'bi-tools' : 'bi-plus-lg'}`} /> {b.label}</span>
                    {a ? (
                      <>
                        <span className="ipd-bed-name">{a.patient_name}</span>
                        <span className="ipd-bed-sub">{humanDuration(minutesSince(a.admitted_at))}</span>
                      </>
                    ) : <span className="ipd-bed-sub">{STATUS_TEXT[b.status]}</span>}
                  </a>
                );
              })}
            </div>
          </section>
        );
      })}

      {isAdmin && (
        <section className="admin-card p-4">
          <h2 className="h5 mb-3">Add a ward</h2>
          <form action={createWard} className="ipd-grid-form">
            <input name="name" required minLength={2} maxLength={80} placeholder="Ward name, e.g. Paediatric Ward" className="admin-select" />
            <select name="kind" className="admin-select" defaultValue="general">
              {WARD_KINDS.map((k) => <option key={k} value={k}>{WARD_KIND_LABEL[k]}</option>)}
            </select>
            <input name="floor" maxLength={40} placeholder="Floor (optional)" className="admin-select" />
            <input name="beds" type="number" min={1} max={200} defaultValue={10} className="admin-select" aria-label="Number of beds" />
            <input name="prefix" maxLength={6} placeholder="Bed prefix, e.g. P" className="admin-select" />
            <input name="rate" type="number" min={0} step={50} defaultValue={800} className="admin-select" aria-label="Daily rate in taka" />
            <button className="btn admin-btn-primary" type="submit">Create ward</button>
          </form>
        </section>
      )}
    </AdminPage>
  );
}
