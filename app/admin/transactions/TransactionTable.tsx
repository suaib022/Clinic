'use client';
import React, { useEffect, useState } from 'react';
import { StatusBadge } from '@/components/admin/ui';

export type Txn = {
  id: string; tranId: string | null; valId: string | null; bankTranId: string | null; amount: number; storeAmount: number | null; currency: string; status: string;
  method: string | null; cardType: string | null; cardBrand: string | null; cardIssuer: string | null; cardNo: string | null; tranDate: string | null; error: string | null;
  createdAt: string; updatedAt: string | null;
  patient: { name: string; uhid: string; mobile: string | null; email: string | null } | null;
  doctor: string | null;
  appointment: { id: string; date: string; time: string; serial: number | null; status: string; paymentStatus: string | null } | null;
  gateway: [string, string][];
};

const NAVY = '#0E1954', CYAN = '#24BCE7';
const money = (n: number, c = 'BDT') => `${c === 'BDT' ? '৳' : c} ${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
const when = (iso?: string | null) => iso ? new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { timeZone: 'Asia/Dhaka', day: '2-digit', month: 'short', year: 'numeric' });
const channel = (t: Txn) => (t.cardType?.split('-').pop() || t.method || '—').replace(/^\w/, (c) => c.toUpperCase());
const tone: Record<string, string> = { completed: '#1f9d57', pending: '#d99a00' };

function Field({ k, v, mono }: { k: string; v?: React.ReactNode; mono?: boolean }) {
  if (v === null || v === undefined || v === '') return null;
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, padding: '9px 0', borderBottom: '1px solid #eef1f6', fontSize: 14 }}>
      <span style={{ color: '#6b7488', flexShrink: 0 }}>{k}</span>
      <span style={{ color: NAVY, fontWeight: 600, textAlign: 'right', wordBreak: 'break-all', fontFamily: mono ? 'ui-monospace, Menlo, monospace' : undefined, fontSize: mono ? 12.5 : 14 }}>{v}</span>
    </div>
  );
}
const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div style={{ margin: '0 0 18px' }}>
    <div style={{ fontSize: 11.5, letterSpacing: '.08em', textTransform: 'uppercase', color: CYAN, fontWeight: 700, marginBottom: 2 }}>{title}</div>
    {children}
  </div>
);

export default function TransactionTable({ txns, dateHead, amountHead }: { txns: Txn[]; dateHead: React.ReactNode; amountHead: React.ReactNode }) {
  const [open, setOpen] = useState<Txn | null>(null);
  const [raw, setRaw] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const close = () => { setOpen(null); setRaw(false); };
  const t = open;

  return (
    <>
      <table className="table align-middle admin-table">
        <thead><tr><th>{dateHead}</th><th>Transaction</th><th>Patient</th><th>Doctor</th><th>Channel</th><th className="text-end">{amountHead}</th><th>Status</th><th /></tr></thead>
        <tbody>
          {txns.map((r) => (
            <tr key={r.id} onClick={() => setOpen(r)} style={{ cursor: 'pointer' }} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setOpen(r)}>
              <td className="num">{day(r.createdAt)}</td>
              <td className="num small">{r.tranId ?? r.valId ?? '—'}</td>
              <td>{r.patient ? <><div className="fw-medium">{r.patient.name}</div><div className="small text-muted num">{r.patient.uhid}</div></> : '—'}</td>
              <td>{r.doctor ?? '—'}</td>
              <td><span style={{ background: '#eaf8fd', color: NAVY, borderRadius: 20, padding: '2px 10px', fontSize: 12.5, fontWeight: 600 }}>{channel(r)}</span></td>
              <td className="text-end num fw-medium">{money(r.amount, r.currency)}</td>
              <td><StatusBadge status={r.status} /></td>
              <td className="text-end text-muted"><i className="bi bi-chevron-right" aria-hidden="true" /></td>
            </tr>
          ))}
        </tbody>
      </table>

      {t && (
        <div role="dialog" aria-modal="true" aria-label="Transaction details" style={{ position: 'fixed', inset: 0, zIndex: 1055 }}>
          <div onClick={close} style={{ position: 'absolute', inset: 0, background: 'rgba(14,25,84,.45)' }} />
          <aside style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: 'min(480px,100%)', background: '#fff', boxShadow: '-12px 0 40px rgba(0,0,0,.2)', overflowY: 'auto' }}>
            <div style={{ background: NAVY, color: '#fff', padding: '22px 24px', position: 'relative' }}>
              <button onClick={close} aria-label="Close" style={{ position: 'absolute', top: 14, right: 16, background: 'none', border: 0, color: '#fff', fontSize: 22, cursor: 'pointer' }}>×</button>
              <div style={{ fontSize: 12, opacity: .75, letterSpacing: '.06em', textTransform: 'uppercase' }}>Transaction</div>
              <div style={{ fontSize: 30, fontWeight: 700, margin: '4px 0 8px' }}>{money(t.amount, t.currency)}</div>
              <span style={{ background: tone[t.status] ?? '#c0392b', color: '#fff', borderRadius: 20, padding: '3px 12px', fontSize: 12.5, fontWeight: 700, textTransform: 'capitalize' }}>{t.status}</span>
              <span style={{ marginLeft: 10, fontSize: 13, opacity: .85 }}>{when(t.createdAt)}</span>
              <div style={{ height: 3, width: 44, background: CYAN, marginTop: 14 }} />
            </div>
            <div style={{ padding: '20px 24px 32px' }}>
              {t.error && <div style={{ background: '#fdecea', color: '#9b2c2c', borderRadius: 8, padding: '10px 12px', fontSize: 13.5, marginBottom: 16 }}>{t.error}</div>}
              <Section title="Payment">
                <Field k="Channel" v={[channel(t), t.cardBrand && t.cardBrand !== t.method ? t.cardBrand : null].filter(Boolean).join(' · ')} />
                <Field k="Card type" v={t.cardType} />
                <Field k="Issuer" v={t.cardIssuer} />
                <Field k="Card number" v={t.cardNo} mono />
                <Field k="Amount" v={money(t.amount, t.currency)} />
                <Field k="Store amount" v={t.storeAmount != null ? money(t.storeAmount, t.currency) : null} />
                <Field k="Gateway time" v={t.tranDate} />
                <Field k="Last updated" v={when(t.updatedAt)} />
              </Section>
              <Section title="Identifiers">
                <Field k="Transaction ID" v={t.tranId} mono />
                <Field k="Validation ID" v={t.valId} mono />
                <Field k="Bank transaction ID" v={t.bankTranId} mono />
              </Section>
              <Section title="Patient">
                {t.patient ? <><Field k="Name" v={t.patient.name} /><Field k="UHID" v={t.patient.uhid} mono /><Field k="Mobile" v={t.patient.mobile} /><Field k="Email" v={t.patient.email} /></> : <Field k="Patient" v="Not linked" />}
              </Section>
              <Section title="Appointment">
                <Field k="Doctor" v={t.doctor} />
                {t.appointment && <>
                  <Field k="Date" v={`${t.appointment.date} at ${t.appointment.time}`} />
                  <Field k="Serial no." v={t.appointment.serial} />
                  <Field k="Appointment status" v={t.appointment.status.replace(/_/g, ' ')} />
                  <Field k="Payment on appointment" v={t.appointment.paymentStatus} />
                </>}
              </Section>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', margin: '4px 0 18px' }}>
                {t.appointment && <a className="btn btn-sm admin-btn-ghost" href={`/appointment/slips/booking?appointment_id=${t.appointment.id}`} target="_blank" rel="noopener noreferrer">Booking slip</a>}
                {t.appointment && t.status === 'completed' && <a className="btn btn-sm admin-btn-ghost" href={`/appointment/slips/payment?appointment_id=${t.appointment.id}`} target="_blank" rel="noopener noreferrer">Payment receipt</a>}
              </div>
              {t.gateway.length > 0 && (
                <Section title="Gateway response">
                  <button onClick={() => setRaw(!raw)} className="btn btn-sm admin-btn-ghost" style={{ margin: '6px 0' }}>{raw ? 'Hide' : 'Show'} {t.gateway.length} fields</button>
                  {raw && t.gateway.map(([k, v]) => <Field key={k} k={k} v={v} mono />)}
                </Section>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
