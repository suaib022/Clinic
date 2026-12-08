'use client';

import { useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';

// A remount within this time (React re-render, quick tab switch) is the same visit.
const LEAVE_DELAY_MS = 1500;
const pending = new Map<string, ReturnType<typeof setTimeout>>();

/** Mount on any staff screen that shows one patient's profile. The patient is told once, when the visitor leaves. */
export default function PatientViewTracker({ patientId }: { patientId: string }) {
    useEffect(() => {
        clearTimeout(pending.get(patientId));
        const supabase = createClient();
        const started = supabase.rpc('start_patient_view', { p_patient: patientId }).then(({ data }) => data as string | null);
        let id: string | null = null;
        void started.then((value) => { id = value; });

        const ping = setInterval(() => { if (id) void supabase.rpc('ping_patient_view', { p_log: id }).then(); }, 60_000);
        const leaveNow = () => { if (id) navigator.sendBeacon('/api/access/end', id); };
        window.addEventListener('pagehide', leaveNow);

        return () => {
            clearInterval(ping);
            window.removeEventListener('pagehide', leaveNow);
            pending.set(patientId, setTimeout(() => void started.then((value) => { id = value; leaveNow(); }), LEAVE_DELAY_MS));
        };
    }, [patientId]);

    return null;
}
