'use client';

import { useEffect, useState } from 'react';

// A new patient leaves for the gateway before reading their login, so it waits in this tab only.
export const NEW_LOGIN_KEY = 'new-patient-login';

export default function NewLoginNotice() {
    const [login, setLogin] = useState<{ uhid: string; pin: string } | null>(null);
    useEffect(() => {
        try { setLogin(JSON.parse(sessionStorage.getItem(NEW_LOGIN_KEY) || 'null')); } catch { /* ignore */ }
    }, []);
    if (!login) return null;
    return (
        <div className="alert alert-info text-start no-print">
            <p className="mb-1"><strong>Your UHID:</strong> {login.uhid}</p>
            <p className="mb-1"><strong>Your Login PIN:</strong> {login.pin}</p>
            <small>Write these down now. You need them to sign in later.</small>
        </div>
    );
}
