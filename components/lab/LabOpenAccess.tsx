'use client';
import { useCallback, useEffect, useState } from 'react';
import { closeLabAccess, listOpenUploads, uploadExtraReport, type OpenUpload } from '@/lib/lab/uploadAccess';

/** Reported patients the lab can still upload for, until it confirms everything is in. */
export default function LabOpenAccess({ refreshKey }: { refreshKey: unknown }) {
  const [rows, setRows] = useState<OpenUpload[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const refresh = useCallback(async () => setRows(await listOpenUploads()), []);
  useEffect(() => { void refresh(); }, [refresh, refreshKey]);

  const run = async (action: () => Promise<{ ok: boolean; message: string }>) => {
    setBusy(true);
    const res = await action();
    setMsg(res.message);
    if (res.ok) setActive(null);
    await refresh();
    setBusy(false);
  };

  const finish = (r: OpenUpload) => {
    if (confirm(`Confirm all reports for ${r.name} are uploaded?\n\nYou will lose access to upload any more to this patient's vault.`)) {
      void run(() => closeLabAccess(r.patientId));
    }
  };

  if (!rows.length && !msg) return null;

  return (
    <div className="card border-0 shadow-sm p-3 mt-3">
      <h5 className="mb-1">Still open for upload</h5>
      <p className="text-muted small">When every report is in, confirm it. That ends your access to the patient&apos;s vault.</p>
      {msg && <div role="status" className="alert alert-info py-2">{msg}</div>}
      {rows.map((r) => (
        <div key={r.patientId} className="border-top py-2">
          <div className="d-flex flex-wrap align-items-center gap-2">
            <div className="me-auto"><span className="fw-semibold">{r.name}</span> <span className="text-muted small">{r.uhid}</span></div>
            <button type="button" className="btn btn-sm btn-outline-primary" disabled={busy} onClick={() => setActive(active === r.patientId ? null : r.patientId)}>Upload another report</button>
            <button type="button" className="btn btn-sm btn-success" disabled={busy} onClick={() => finish(r)}>All reports uploaded</button>
          </div>
          {active === r.patientId && (
            <form className="row g-2 mt-1" action={(data) => run(() => uploadExtraReport(data))}>
              <input type="hidden" name="patientId" value={r.patientId} />
              <div className="col-md-4"><input name="title" className="form-control form-control-sm" placeholder="Report title" aria-label="Report title" maxLength={120} required /></div>
              <div className="col-md-5"><input type="file" name="file" className="form-control form-control-sm" accept=".pdf,image/jpeg,image/png,image/webp" aria-label="Report file" required /></div>
              <div className="col-auto"><button type="submit" className="btn btn-sm btn-primary" disabled={busy}>{busy ? 'Uploading…' : 'Upload'}</button></div>
            </form>
          )}
        </div>
      ))}
    </div>
  );
}
