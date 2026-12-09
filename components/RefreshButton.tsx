'use client';

import React, { useTransition } from 'react';
import { useRouter } from 'next/navigation';

/** Re-fetches the current page's server data without a full reload (keeps scroll, filters and open panels). */
export default function RefreshButton() {
    const router = useRouter();
    const [pending, start] = useTransition();
    return (
        <button
            type="button"
            onClick={() => start(() => router.refresh())}
            disabled={pending}
            title="Refresh data"
            aria-label="Refresh data"
            className="no-print"
            style={{
                position: 'fixed', right: 20, bottom: 20, zIndex: 1040, width: 46, height: 46, borderRadius: '50%',
                border: 0, background: '#0E1954', color: '#fff', fontSize: 20, display: 'grid', placeItems: 'center',
                boxShadow: '0 6px 18px rgba(14,25,84,.35)', cursor: pending ? 'progress' : 'pointer',
            }}
        >
            <i className="bi bi-arrow-clockwise" aria-hidden="true" style={{ display: 'block', animation: pending ? 'refresh-spin .8s linear infinite' : undefined }} />
            <style>{'@keyframes refresh-spin{to{transform:rotate(360deg)}}@media print{.no-print{display:none!important}}'}</style>
        </button>
    );
}
