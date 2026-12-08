'use client';
import { useEffect, useState } from 'react';

const GESTURE_MS = 1000; // a request starting this soon after a click belongs to that click
const CHAIN_MS = 150;    // ...and so does the next one in the same chain (action, then refresh)
const MAX_MS = 45_000;   // never lock the screen for good

/**
 * One loading screen for the whole site: any request a click, submit or choice starts (server action, API,
 * Supabase, page change) fades the page and blocks a second tap. Polls and live updates start without a
 * gesture, so they stay silent. Put data-no-loading on areas that should never show it (chat, bell).
 */
export default function ActionOverlay() {
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const original = window.fetch;
    let pending = 0, until = 0, locked = false;
    let hide: ReturnType<typeof setTimeout> | undefined;
    let giveUp: ReturnType<typeof setTimeout> | undefined;
    const lock = (on: boolean) => {
      locked = on;
      setBusy(on);
      clearTimeout(giveUp);
      if (on) giveUp = setTimeout(() => { pending = 0; lock(false); }, MAX_MS);
    };

    const gesture = (e: Event) => {
      const t = e.target as Element;
      // Clicking into a text box is typing, not an action: search-as-you-type must not lock the field.
      if (e.type === 'click' && t.closest?.('textarea, input:not([type=submit]):not([type=button]):not([type=checkbox]):not([type=radio])')) return;
      if (e.type === 'keydown' && (e as KeyboardEvent).key !== 'Enter') return;
      until = t.closest?.('[data-no-loading]') ? 0 : Date.now() + GESTURE_MS;
    };
    const swallow = (e: KeyboardEvent) => {
      if (locked && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); }
    };
    const events = ['click', 'submit', 'change', 'keydown'];
    window.addEventListener('keydown', swallow, true);
    events.forEach((n) => window.addEventListener(n, gesture, true));

    // Plain links reload the whole page without fetch (Next's <Link> cancels the click, so it is skipped here).
    const leave = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.target || a.hasAttribute('download') || a.origin !== location.origin) return;
      if (a.pathname.startsWith('/api/') || (a.pathname === location.pathname && a.search === location.search)) return;
      lock(true);
    };
    const back = () => lock(false); // returning with the browser's Back button restores this page as it was
    window.addEventListener('click', leave);
    window.addEventListener('pageshow', back);

    window.fetch = async (input, init) => {
      const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
      if (Date.now() > until || init?.keepalive || headers.has('next-router-prefetch') || headers.has('x-no-loading')) return original(input, init);
      pending++;
      clearTimeout(hide);
      lock(true);
      const done = () => {
        pending = Math.max(0, pending - 1);
        until = Math.max(until, Date.now() + CHAIN_MS);
        if (!pending) hide = setTimeout(() => lock(false), CHAIN_MS);
      };
      try {
        const res = await original(input, init);
        // Pages and server actions stream: their headers arrive long before the new screen does.
        if (headers.has('rsc') || headers.has('next-action')) void res.clone().arrayBuffer().catch(() => {}).then(done);
        else done();
        return res;
      } catch (e) {
        done();
        throw e;
      }
    };

    return () => {
      window.fetch = original;
      window.removeEventListener('keydown', swallow, true);
      window.removeEventListener('click', leave);
      window.removeEventListener('pageshow', back);
      events.forEach((n) => window.removeEventListener(n, gesture, true));
      clearTimeout(hide);
      clearTimeout(giveUp);
    };
  }, []);

  if (!busy) return null;
  return (
    <div className="action-overlay" role="status" aria-live="polite">
      <div className="action-overlay-box">
        <div className="spinner-border" aria-hidden="true" />
        <span>Please wait…</span>
      </div>
    </div>
  );
}
