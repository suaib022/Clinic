'use client';
import { useEffect, useState } from 'react';

// Every entry on screen asks at once; they share one request.
const cache = new Map<string, Promise<string | null>>();
let waiting: { uhid: string; resolve: (e: string | null) => void }[] = [];

async function flush() {
  const batch = waiting;
  waiting = [];
  for (let i = 0; i < batch.length; i += 100) {
    const part = batch.slice(i, i + 100);
    let found: Record<string, string | null> = {};
    try {
      const res = await fetch('/api/patients/emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-no-loading': '1' },
        body: JSON.stringify({ uhids: part.map((p) => p.uhid) }),
      });
      if (!res.ok) throw new Error(String(res.status));
      found = await res.json();
    } catch {
      part.forEach((p) => cache.delete(p.uhid)); // try again next time
    }
    part.forEach((p) => p.resolve(found[p.uhid] ?? null));
  }
}

function lookup(uhid: string) {
  let hit = cache.get(uhid);
  if (!hit) {
    hit = new Promise((resolve) => {
      if (!waiting.length) setTimeout(flush, 0);
      waiting.push({ uhid, resolve });
    });
    cache.set(uhid, hit);
  }
  return hit;
}

/** A patient's contact email (their own or the family account's), for doctor and compounder screens. */
export default function PatientEmail({ uhid, className = '', fallback = null }: { uhid?: string | null; className?: string; fallback?: React.ReactNode }) {
  const [email, setEmail] = useState<{ uhid: string; value: string | null } | null>(null);
  useEffect(() => {
    if (!uhid) return;
    let on = true;
    void lookup(uhid).then((value) => { if (on) setEmail({ uhid, value }); });
    return () => { on = false; };
  }, [uhid]);
  const value = email && email.uhid === uhid ? email.value : null;
  if (!value) return <>{fallback}</>;
  return (
    <a href={`mailto:${value}`} className={`text-decoration-none text-break ${className}`} onClick={(e) => e.stopPropagation()}>
      <i className="bi bi-envelope me-1" aria-hidden="true" />{value}
    </a>
  );
}
