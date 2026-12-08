import { describe, expect, it } from 'vitest';
import { isDashboardPath, isSoftNavigable, roleForPath, toSidebarRole } from '../../lib/dashboardRole';

describe('dashboard role', () => {
    it('frames dashboards only, not public or login pages', () => {
        expect(roleForPath('/lab/queue')).toBe('technician');
        for (const p of ['/', '/doctors', '/doctors/3', '/admin/login', '/doctor/login', '/patient/login'])
            expect(isDashboardPath(p)).toBe(false);
        expect(isDashboardPath('/notifications')).toBe(true);
        expect(toSidebarRole('lab_staff')).toBe('technician');
        const soft = (u: string) => isSoftNavigable(new URL(u, 'http://x'), 'http://x');
        expect(soft('/admin/feedback?kind=lab')).toBe(true);
        for (const u of ['/admin/reports/export?type=payments', '/api/admin/flow-log', '/', 'mailto:a@b.c', 'http://y/admin/doctors'])
            expect(soft(u)).toBe(false);
    });
});
