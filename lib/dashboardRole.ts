import type { Role } from '@/components/DashboardSidebar';

const PREFIX_ROLES: Record<string, Role> = {
    admin: 'admin', doctor: 'doctor', patient: 'patient', compounder: 'compounder', lab: 'technician',
};
const SHARED = ['/notifications', '/account'];

/** Role named by the URL itself, or null for public, login and shared pages. */
export function roleForPath(pathname: string): Role | null {
    const [, first, second] = pathname.split('/');
    if (!second || second === 'login') return null;
    return PREFIX_ROLES[first] ?? null;
}

export const isDashboardPath = (pathname: string) => SHARED.includes(pathname) || roleForPath(pathname) !== null;

/** Same-site dashboard URLs that can change page without a reload (downloads are route handlers). */
export const isSoftNavigable = (url: URL, origin: string) =>
    url.origin === origin && isDashboardPath(url.pathname) && !url.pathname.endsWith('/export');

export function toSidebarRole(dbRole?: string | null): Role {
    if (dbRole === 'lab_staff' || dbRole === 'technician') return 'technician';
    return dbRole === 'admin' || dbRole === 'doctor' || dbRole === 'compounder' ? dbRole : 'patient';
}
