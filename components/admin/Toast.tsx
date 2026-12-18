'use client';
import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

// Shows a short message for status keys the pages already put in the URL, then removes them from the address bar.
const MESSAGES: Record<string, string> = {
  created: 'Saved.', updated: 'Changes saved.', reset: 'Password reset.', removed: 'Removed.',
  booked: 'Appointment booked.', rescheduled: 'Appointment moved.', ok: 'Done.',
};

export default function Toast() {
  const [msg, setMsg] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null);
  const query = useSearchParams().toString();
  useEffect(() => {
    const url = new URL(window.location.href);
    let found: { text: string; tone: 'ok' | 'error' } | null = null;
    const err = url.searchParams.get('error');
    if (err) found = { text: err, tone: 'error' };
    else for (const k of Object.keys(MESSAGES)) if (url.searchParams.has(k)) {
      // ?ok=<message> carries its own text; the other keys use the fixed messages.
      const v = url.searchParams.get(k);
      found = { text: k === 'ok' && v && v !== '1' ? v : MESSAGES[k], tone: 'ok' }; break;
    }
    if (!found) return;
    ['error', ...Object.keys(MESSAGES)].forEach((k) => url.searchParams.delete(k));
    window.history.replaceState(null, '', url.pathname + (url.search ? url.search : ''));
    setMsg(found);
  }, [query]);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 5000);
    return () => clearTimeout(t);
  }, [msg]);
  if (!msg) return null;
  return (
    <div role="status" aria-live="polite" className={`admin-toast ${msg.tone}`}>
      <i className={`bi ${msg.tone === 'error' ? 'bi-exclamation-circle' : 'bi-check-circle'}`} aria-hidden="true" />
      <span>{msg.text}</span>
      <button type="button" className="admin-toast-close" aria-label="Close" onClick={() => setMsg(null)}>×</button>
    </div>
  );
}
