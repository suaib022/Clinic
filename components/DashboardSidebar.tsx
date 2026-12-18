'use client';

import { ClinicLanguage, useBangla, navBangla } from './ClinicLanguage';
import Link from 'next/link';
import { PanelLeft } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import SidebarLogoutButton from '@/components/SidebarLogoutButton';
import NotificationBell from '@/components/notifications/NotificationBell';
import { useNotifications } from '@/components/notifications/useNotifications';
import { useAuth } from '@/components/AuthProvider';

export type Role = 'patient' | 'doctor' | 'admin' | 'compounder' | 'technician';

type NavLink = { href: string; label: string; icon: string };

const inpatient = { title: 'Inpatient & Emergency', links: [
            { href: '/admin/wards', label: 'Wards & Beds', icon: 'bi-hospital' },
            { href: '/admin/emergency', label: 'Emergency', icon: 'bi-heart-pulse' },
        ] };

const SECTIONS: Record<Role, Array<{ title: string; links: NavLink[] }>> = {
    patient: [
        { title: '', links: [
            { href: '/patient/dashboard', label: 'Dashboard', icon: 'bi-grid' },
        ] },
        { title: 'Appointments', links: [
            { href: '/patient/book', label: 'Book Appointment', icon: 'bi-plus-circle' },
            { href: '/patient/appointments', label: 'My Appointments', icon: 'bi-calendar-check' },
        ] },
        { title: 'Health', links: [
            { href: '/patient/records', label: 'Medical Records', icon: 'bi-file-medical' },
            { href: '/patient/prescriptions', label: 'Prescriptions', icon: 'bi-capsule' },
            { href: '/patient/members', label: 'My Family / Patients', icon: 'bi-people' },
            { href: '/patient/access-log', label: 'Access Log', icon: 'bi-shield-lock' },
        ] },
        { title: 'Account', links: [
            { href: '/notifications', label: 'Notifications', icon: 'bi-bell' },
            { href: '/patient/settings', label: 'Profile Settings', icon: 'bi-gear' },
        ] },
    ],
    doctor: [
        { title: '', links: [
            { href: '/doctor/dashboard', label: 'Dashboard', icon: 'bi-grid' },
        ] },
        { title: 'Today', links: [
            { href: '/doctor/chamber', label: 'Chamber Desk', icon: 'bi-door-open-fill' },
            { href: '/doctor/prescriptions', label: 'Prescriptions', icon: 'bi-capsule' },
            { href: '/doctor/queue', label: 'Live Queue', icon: 'bi-broadcast' },
            { href: '/doctor/appointments', label: 'Today\'s Appointments', icon: 'bi-calendar-check' },
        ] },
        { title: 'Patients', links: [
            { href: '/doctor/all-appointments', label: 'All Appointments', icon: 'bi-list-ul' },
            { href: '/doctor/patients', label: 'Patient Records', icon: 'bi-file-medical' },
            { href: '/doctor/feedback', label: 'Patient Feedback', icon: 'bi-chat-square-text' },
        ] },
        inpatient,
        { title: 'Availability', links: [
            { href: '/doctor/schedule', label: 'My Schedule', icon: 'bi-clock' },
            { href: '/doctor/leave', label: 'Leave Requests', icon: 'bi-calendar-x' },
        ] },
        { title: 'Account', links: [
            { href: '/notifications', label: 'Notifications', icon: 'bi-bell' },
            { href: '/doctor/profile', label: 'Profile', icon: 'bi-person' },
        ] },
    ],
    admin: [
        { title: '', links: [
            { href: '/admin/dashboard', label: 'Dashboard', icon: 'bi-grid' },
        ] },
        { title: 'Front desk', links: [
            { href: '/admin/appointments', label: 'All Appointments', icon: 'bi-calendar-check' },
            { href: '/admin/patients', label: 'Patients', icon: 'bi-person-badge' },
            { href: '/admin/billing', label: 'Billing & Payments', icon: 'bi-receipt' },
            { href: '/admin/pharmacy', label: 'Pharmacy', icon: 'bi-capsule' },
            { href: '/admin/transactions', label: 'Transactions', icon: 'bi-credit-card-2-front' },
        ] },
        { title: 'Clinic', links: [
            { href: '/admin/doctors', label: 'Doctors', icon: 'bi-people' },
            { href: '/admin/compounders', label: 'Compounders', icon: 'bi-person-badge-fill' },
            { href: '/admin/specialities', label: 'Departments', icon: 'bi-diagram-3' },
        ] },
        inpatient,
        { title: 'Queue', links: [
            { href: '/admin/queue-board', label: 'Live Clinic Board', icon: 'bi-broadcast' },
            { href: '/admin/queue-reports', label: 'Queue Reports', icon: 'bi-graph-up' },
            { href: '/admin/queue-settings', label: 'Queue Settings', icon: 'bi-sliders' },
            { href: '/admin/flow-lab', label: 'Flow Lab', icon: 'bi-diagram-3' },
        ] },
        { title: 'Laboratory', links: [
            { href: '/admin/lab', label: 'Laboratory', icon: 'bi-flask' },
            { href: '/admin/lab-settings', label: 'Lab Settings', icon: 'bi-droplet' },
        ] },
        { title: 'Insights', links: [
            { href: '/admin/reports', label: 'Health Insights', icon: 'bi-bar-chart' },
            { href: '/admin/feedback', label: 'Feedback', icon: 'bi-chat-square-text' },
        ] },
        { title: 'Access', links: [
            { href: '/admin/staff', label: 'Staff accounts', icon: 'bi-person-plus' },
            { href: '/admin/users', label: 'Users & roles', icon: 'bi-people' },
            { href: '/admin/permissions', label: 'Permissions', icon: 'bi-shield-lock' },
        ] },
        { title: 'Account', links: [
            { href: '/notifications', label: 'Notifications', icon: 'bi-bell' },
            { href: '/admin/settings', label: 'Settings', icon: 'bi-gear' },
        ] },
    ],
    compounder: [
        { title: '', links: [
            { href: '/compounder/dashboard', label: 'Dashboard', icon: 'bi-grid' },
        ] },
        { title: 'Patients', links: [
            { href: '/compounder/queue', label: 'Live Queue', icon: 'bi-broadcast' },
            { href: '/compounder/bookings', label: 'Appointments', icon: 'bi-calendar-check' },
            { href: '/compounder/walk-in', label: 'Add Walk-in', icon: 'bi-person-plus' },
        ] },
        inpatient,
        { title: 'Account', links: [
            { href: '/notifications', label: 'Notifications', icon: 'bi-bell' },
            { href: '/account', label: 'Profile', icon: 'bi-person' },
        ] },
    ],
    technician: [
        { title: 'Lab', links: [
            { href: '/lab/queue', label: 'Lab Queue', icon: 'bi-droplet' },
            { href: '/lab/register', label: 'Register / Queue Patient', icon: 'bi-person-plus' },
            { href: '/lab/reports', label: 'Reports', icon: 'bi-file-earmark-check' },
            { href: '/lab/feedback', label: 'Test Feedback', icon: 'bi-chat-square-text' },
        ] },
        { title: 'Account', links: [
            { href: '/notifications', label: 'Notifications', icon: 'bi-bell' },
            { href: '/account', label: 'Profile', icon: 'bi-person' },
        ] },
    ],
};

const ROLE_TITLES: Record<Role, string> = {
    patient: 'Patient Portal',
    doctor: 'Doctor Panel',
    admin: 'Admin Center',
    compounder: 'Staff Portal',
    technician: 'Lab Portal',
};

export default function DashboardSidebar({ role }: { role: Role }) {
    const bn = useBangla();
    const t = (v:string) => bn ? navBangla[v] || v : v;
    const pathname = usePathname();
    const { user } = useAuth();
    const [menuOpen, setMenuOpen] = useState(false);
    const { unread } = useNotifications(user?.id ?? null, 1);
    const sections = process.env.NEXT_PUBLIC_DEMO_MODE === '1'
        ? SECTIONS[role].filter(section => section.title !== 'Access')
        : SECTIONS[role];
    const [collapsed, setCollapsed] = useState(false);
    // Read after mount: the server render cannot know the saved choice.
    useEffect(() => setCollapsed(localStorage.getItem('sidebar-collapsed') === '1'), []);
    // Animate only after a click, not when the saved choice is restored on load.
    const [animate, setAnimate] = useState(false);
    const toggleCollapsed = () => {
        setAnimate(true);
        localStorage.setItem('sidebar-collapsed', collapsed ? '0' : '1');
        setCollapsed(!collapsed);
    };
    const isActive = (href: string) => pathname === href || pathname.startsWith(href + '/');

    return (
        <>
            {/* Phones: top bar with menu + role title + notification bell */}
            <div
                className="d-md-none position-fixed top-0 start-0 end-0 bg-white shadow-sm d-flex align-items-center justify-content-between px-3"
                style={{ height: 56, zIndex: 1040, borderBottom: '1px solid #e2e8f0' }}
            >
                <button
                    type="button"
                    className="btn btn-link text-dark p-1"
                    aria-label="Menu"
                    aria-expanded={menuOpen}
                    onClick={() => setMenuOpen((o) => !o)}
                    style={{ fontSize: 24 }}
                >
                    <i className={`bi ${menuOpen ? 'bi-x-lg' : 'bi-list'}`} aria-hidden="true" />
                </button>
                <div className="d-flex align-items-center gap-2">
                    <img src="/assets/img/oushodh-icon.png" alt="" width={24} height={24} style={{ borderRadius: 6 }} />
                    <strong style={{ color: '#08826F', fontSize: '15px' }}>{t(ROLE_TITLES[role])}</strong>
                </div>
                {user ? <NotificationBell userId={user.id} /> : <span style={{ width: 46 }} />}
                {menuOpen && (
                    <nav
                        className="position-absolute start-0 end-0 bg-white shadow border-top"
                        style={{ top: 56, maxHeight: 'calc(100vh - 56px)', overflowY: 'auto' }}
                    >
                        <ul className="nav flex-column p-2 m-0" style={{ fontSize: 14 }}>
                            {sections.map((section) => (
                            <React.Fragment key={section.title}>
                            {section.title && <li className="sidebar-section">{t(section.title)}</li>}
                            {section.links.map((link) => {
                                const isNotifications = link.href === '/notifications';
                                return (
                                    <li className="nav-item" key={link.href}>
                                        <Link
                                            href={link.href}
                                            onClick={() => setMenuOpen(false)}
                                            className={`nav-link d-flex align-items-center justify-content-between py-2 px-3 rounded-3 ${isActive(link.href) ? 'active-nav-link' : 'text-dark'}`}
                                        >
                                            <div className="d-flex align-items-center gap-3">
                                                <i className={`bi ${link.icon}`} />
                                                <span>{t(link.label)}</span>
                                            </div>
                                            {isNotifications && unread > 0 && (
                                                <span
                                                    className="badge rounded-pill bg-danger"
                                                    style={{ fontSize: '11px', padding: '3px 8px' }}
                                                >
                                                    {unread > 99 ? '99+' : unread}
                                                </span>
                                            )}
                                        </Link>
                                    </li>
                                );
                            })}
                            </React.Fragment>
                            ))}
                            <li className="nav-item px-2 pt-2">
                                <ClinicLanguage /><SidebarLogoutButton />
                            </li>
                        </ul>
                    </nav>
                )}
            </div>

            {/* Desktop: Standalone Notification Icon in top-right */}
            {user && (
                <div
                    className="d-none d-md-block position-fixed"
                    style={{ top: 20, right: 32, zIndex: 1040 }}
                >
                    <NotificationBell userId={user.id} />
                </div>
            )}

            {/* Desktop: Sticky Sidebar Navigation */}
            <div
                className={`dashboard-sidebar bg-white shadow-sm d-none d-md-flex flex-column flex-shrink-0${collapsed ? ' is-collapsed' : ''}${animate ? ' is-animated' : ''}`}
            >
                <div className="d-flex align-items-center mb-2">
                    <h6 className="sidebar-title sidebar-fade m-0 fw-bold oc-side-brand" style={{ color: '#08826F' }}>
                        <img src="/assets/img/oushodh-icon.png" alt="" width={30} height={30} />
                        <span><b>{t(ROLE_TITLES[role])}</b><small>Oushodh Clinic</small></span>
                    </h6>
                    <button type="button" className="sidebar-toggle" onClick={toggleCollapsed} aria-expanded={!collapsed}
                        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
                        <PanelLeft size={18} strokeWidth={1.8} aria-hidden="true" />
                    </button>
                </div>
                <ul className="sidebar-list nav nav-pills flex-column flex-nowrap flex-grow-1">
                    {sections.map((section) => (
                        <React.Fragment key={section.title}>
                            {section.title && <li className="sidebar-section"><span className="sidebar-fade">{t(section.title)}</span></li>}
                            {section.links.map((link) => {
                                const hasUnread = link.href === '/notifications' && unread > 0;
                                return (
                                    <li className="nav-item" key={link.href}>
                                        <Link
                                            href={link.href}
                                            className={`nav-link d-flex align-items-center position-relative rounded-3 ${isActive(link.href) ? 'active-nav-link' : 'text-dark hover-bg-light'}`}
                                            title={collapsed ? t(link.label) : undefined}
                                            aria-label={t(link.label)}
                                        >
                                            <i className={`bi ${link.icon}`} aria-hidden="true" />
                                            <span className="sidebar-label sidebar-fade">{t(link.label)}</span>
                                            {hasUnread && <span className="sidebar-fade badge rounded-pill bg-danger ms-auto" style={{ fontSize: 11 }}>{unread > 99 ? '99+' : unread}</span>}
                                            {hasUnread && collapsed && <span className="position-absolute rounded-circle bg-danger" style={{ top: 4, right: 6, width: 8, height: 8 }} />}
                                        </Link>
                                    </li>
                                );
                            })}
                        </React.Fragment>
                    ))}
                </ul>
                <div className="pt-2 mt-2 border-top">
                    {!collapsed && <ClinicLanguage />}<SidebarLogoutButton />
                </div>
            </div>
        </>
    );
}
