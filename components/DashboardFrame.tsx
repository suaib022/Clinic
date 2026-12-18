'use client';

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import HealthcareChatWidget from '@/components/chat/HealthcareChatWidget';
import RefreshButton from '@/components/RefreshButton';
import DashboardSidebar, { type Role } from '@/components/DashboardSidebar';
import { useAuth } from '@/components/AuthProvider';
import { createClient } from '@/lib/supabase/client';
import { roleForPath, toSidebarRole, isDashboardPath, isSoftNavigable } from '@/lib/dashboardRole';

/** Lives in the root layout, so the sidebar stays mounted while dashboard pages change. */
export default function DashboardFrame({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const { user } = useAuth();
    const router = useRouter();
    const pathRole = roleForPath(pathname);
    const [role, setRole] = useState<Role | null>(pathRole);

    if (pathRole && pathRole !== role) setRole(pathRole);

    // The shared page (/notifications) opened directly: the URL names no role, so ask.
    const needsLookup = isDashboardPath(pathname) && !pathRole && !role && !!user;
    useEffect(() => {
        if (!needsLookup) return;
        createClient().from('users').select('role').eq('id', user!.id).single()
            .then(({ data }) => setRole(toSidebarRole(data?.role)));
    }, [needsLookup, user]);

    // A plain <a> or GET form would reload the document and redraw the sidebar. Window listeners run after
    // React's, so Next <Link> and server-action forms have already called preventDefault.
    useEffect(() => {
        if (!isDashboardPath(pathname)) return;
        const go = (e: Event, url: URL) => {
            if (!isSoftNavigable(url, location.origin)) return;
            e.preventDefault();
            router.push(url.pathname + url.search + url.hash);
        };
        const onClick = (e: MouseEvent) => {
            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            const a = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
            if (!a || a.target || a.hasAttribute('download') || a.getAttribute('href')!.startsWith('#')) return;
            go(e, new URL(a.href));
        };
        const onSubmit = (e: SubmitEvent) => {
            const form = e.target as HTMLFormElement;
            if (e.defaultPrevented || form.getAttribute('method')?.toLowerCase() !== 'get') return;
            const url = new URL(form.getAttribute('action') || location.pathname, location.href);
            url.search = new URLSearchParams(new FormData(form) as unknown as Record<string, string>).toString();
            go(e, url);
        };
        window.addEventListener('click', onClick);
        window.addEventListener('submit', onSubmit);
        return () => {
            window.removeEventListener('click', onClick);
            window.removeEventListener('submit', onSubmit);
        };
    }, [pathname, router]);

    if (pathname === '/login' || pathname === '/signup') return <>{children}</>;
    // The Aura chat/call widget is for public pages only.
    if (!isDashboardPath(pathname)) return <>{children}<HealthcareChatWidget /></>;

    return (
        <div className="d-flex align-items-stretch">
            {role && <DashboardSidebar role={role} />}
            <div className="flex-grow-1" style={{ minWidth: 0 }}>{children}</div>
            <RefreshButton />
        </div>
    );
}
