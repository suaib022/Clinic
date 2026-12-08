'use client';

import { useState } from 'react';
import { startPayment } from '@/lib/payment/client';

export default function RetryPaymentButton({ appointmentId }: { appointmentId: string }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    return (
        <>
            <button
                type="button"
                className="btn btn-success px-4 py-2"
                disabled={busy}
                onClick={async () => {
                    setBusy(true);
                    const message = await startPayment(appointmentId);
                    if (message) { setError(message); setBusy(false); }
                }}
            >
                {busy ? 'Connecting...' : 'Try payment again'}
            </button>
            {error && <div className="text-danger small w-100">{error}</div>}
        </>
    );
}
