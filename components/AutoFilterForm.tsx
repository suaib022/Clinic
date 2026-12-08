'use client';

import React, { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';

// Hidden rather than removed when idle, so the fields beside it never move.
export function ClearFilters({ active, onClick }: { active: boolean; onClick: () => void }) {
    return (
        <button type="button" className={`filter-clear${active ? '' : ' invisible'}`} onClick={onClick} aria-label="Clear filters" title="Clear filters">
            <i className="bi bi-x-lg" aria-hidden="true" />
        </button>
    );
}

/** A GET filter form that applies itself while typing or selecting. Fields set data-empty if "" is not their unfiltered value. */
export default function AutoFilterForm({ active, children, ...props }: { active?: boolean } & React.FormHTMLAttributes<HTMLFormElement>) {
    const router = useRouter();
    const pathname = usePathname();
    const ref = useRef<HTMLFormElement>(null);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);

    const apply = () => {
        const params = new URLSearchParams();
        new FormData(ref.current!).forEach((v, k) => { if (v) params.append(k, String(v)); });
        router.replace(`${pathname}?${params}`, { scroll: false });
    };
    const schedule = (ms: number) => {
        clearTimeout(timer.current);
        timer.current = setTimeout(apply, ms);
    };

    const onChange = (e: React.FormEvent<HTMLFormElement>) => {
        const el = e.target as HTMLInputElement;
        // Preset ranges and hand-picked dates exclude each other.
        const range = ref.current!.elements.namedItem('range') as HTMLSelectElement | null;
        if (range && el.type === 'date') range.value = 'custom';
        if (range && el === (range as unknown) && range.value !== 'custom') {
            ref.current!.querySelectorAll<HTMLInputElement>('input[type="date"]').forEach((d) => { d.value = ''; });
        }
        // A from–to pair never ends before it starts: the other end follows the date just picked.
        const [from, to] = ref.current!.querySelectorAll<HTMLInputElement>('input[type="date"]');
        if (el.type === 'date' && from?.value && to?.value && from.value > to.value) (el === from ? to : from).value = el.value;
        // Typing (search text, date digits) waits for a pause; a select applies at once.
        schedule(el.tagName === 'SELECT' ? 0 : 400);
    };

    const clear = () => {
        ref.current!.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input:not([type="hidden"]), select').forEach((el) => {
            el.value = el.dataset.empty ?? (el instanceof HTMLSelectElement ? el.options[0]?.value ?? '' : '');
        });
        schedule(0);
    };

    return (
        <form {...props} ref={ref} method="get" onChange={onChange} onSubmit={(e) => { e.preventDefault(); schedule(0); }}>
            {children}
            <ClearFilters active={!!active} onClick={clear} />
        </form>
    );
}
