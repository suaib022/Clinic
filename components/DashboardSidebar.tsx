'use client';

import Link from 'next/link';
import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import SidebarLogoutButton from '@/components/SidebarLogoutButton';
import NotificationBell from '@/components/notifications/NotificationBell';
import { useNotifications } from '@/components/notifications/useNotifications';
import { useAuth } from '@/components/AuthProvider';

type Role = 'patient' | 'doctor' | 'admin' | 'compounder' | 'technician';

const LINKS: Record<Role, Array<{ href: string; label: string; icon: string }>> = {
    patient: [
        { href: '/patient/dashboard', label: 'Dashboard', icon: 'bi-grid' },
        { href: '/patient/members', label: 'My Family / Patients', icon: 'bi-people' },
        { href: '/patient/appointments', label: 'My Appointments', icon: 'bi-calendar-check' },
        { href: '/patient/book', label: 'Book Appointment', icon: 'bi-plus-circle' },
        { href: '/patient/records', label: 'Medical Records', icon: 'bi-file-medical' },
        { href: '/notifications', label: 'Notifications', icon: 'bi-bell' },
        { href: '/patient/settings', label: 'Profile Settings', icon: 'bi-gear' },
    ],
    doctor: [
        { href: '/doctor/dashboard', label: 'Dashboard', icon: 'bi-grid' },
        { href: '/doctor/chamber', label: 'Chamber Desk', icon: 'bi-door-open-fill' },
        { href: '/doctor/queue', label: 'Live Queue', icon: 'bi-broadcast' },
        { href: '/dashboard/triage', label: 'Aura Triage Desk', icon: 'bi-robot' },
        { href: '/doctor/appointments', label: 'Today\'s Appointments', icon: 'bi-calendar-check' },
        { href: '/doctor/all-appointments', label: 'All Appointments', icon: 'bi-list-ul' },
        { href: '/doctor/patients', label: 'Patient Records', icon: 'bi-file-medical' },
        { href: '/doctor/feedback', label: 'Patient Feedback', icon: 'bi-chat-square-text' },
        { href: '/doctor/schedule', label: 'My Schedule', icon: 'bi-clock' },
        { href: '/doctor/leave', label: 'Leave Requests', icon: 'bi-calendar-x' },
        { href: '/notifications', label: 'Notifications', icon: 'bi-bell' },
        { href: '/doctor/profile', label: 'Profile', icon: 'bi-person' },
    ],
    admin: [
        { href: '/admin/dashboard', label: 'Dashboard', icon: 'bi-grid' },
        { href: '/admin/queue-board', label: 'Live Clinic Board', icon: 'bi-broadcast' },
        { href: '/dashboard/triage', label: 'Aura Triage Desk', icon: 'bi-robot' },
        { href: '/admin/appointments', label: 'All Appointments', icon: 'bi-calendar-check' },
        { href: '/admin/doctors', label: 'Doctors', icon: 'bi-people' },
        { href: '/admin/patients', label: 'Patients', icon: 'bi-person-badge' },
        { href: '/admin/compounders', label: 'Compounders', icon: 'bi-person-badge-fill' },
        { href: '/admin/specialities', label: 'Departments', icon: 'bi-diagram-3' },
        { href: '/admin/billing', label: 'Billing & Payments', icon: 'bi-receipt' },
        { href: '/admin/reports', label: 'Health Insights', icon: 'bi-bar-chart' },
        { href: '/admin/feedback', label: 'Feedback', icon: 'bi-chat-square-text' },
        { href: '/admin/queue-reports', label: 'Queue Reports', icon: 'bi-graph-up' },
        { href: '/admin/queue-settings', label: 'Queue Settings', icon: 'bi-sliders' },
        { href: '/admin/flow-lab', label: 'Flow Lab', icon: 'bi-diagram-3' },
        { href: '/admin/lab', label: 'Laboratory', icon: 'bi-flask' },
        { href: '/admin/permissions', label: 'Permissions', icon: 'bi-shield-lock' },
        { href: '/admin/staff', label: 'Staff accounts', icon: 'bi-person-plus' },
        { href: '/admin/users', label: 'Users & roles', icon: 'bi-people' },
        { href: '/admin/lab-settings', label: 'Lab Settings', icon: 'bi-droplet' },
        { href: '/notifications', label: 'Notifications', icon: 'bi-bell' },
        { href: '/admin/settings', label: 'Settings', icon: 'bi-gear' },
    ],
    compounder: [
        { href: '/compounder/dashboard', label: 'Dashboard', icon: 'bi-grid' },
        { href: '/compounder/queue', label: 'Live Queue', icon: 'bi-broadcast' },
        { href: '/compounder/bookings', label: 'Appointments', icon: 'bi-calendar-check' },
        { href: '/compounder/walk-in', label: 'Add Walk-in', icon: 'bi-person-plus' },
        { href: '/notifications', label: 'Notifications', icon: 'bi-bell' },
    ],
    technician: [
        { href: '/lab/queue', label: 'Lab Queue', icon: 'bi-droplet' },
        { href: '/lab/register', label: 'Register / Queue Patient', icon: 'bi-person-plus' },
        { href: '/lab/reports', label: 'Reports', icon: 'bi-file-earmark-check' },
        { href: '/lab/feedback', label: 'Test Feedback', icon: 'bi-chat-square-text' },
        { href: '/notifications', label: 'Notifications', icon: 'bi-bell' },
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
    const pathname = usePathname();
    const { user } = useAuth();
    const [menuOpen, setMenuOpen] = useState(false);
    const { unread } = useNotifications(user?.id ?? null, 1);
    const links = LINKS[role];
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
                    <i className="bi bi-shield-check" style={{ color: '#1B2978', fontSize: '18px' }} />
                    <strong style={{ color: '#1B2978', fontSize: '15px' }}>{ROLE_TITLES[role]}</strong>
                </div>
                {user ? <NotificationBell userId={user.id} /> : <span style={{ width: 46 }} />}
                {menuOpen && (
                    <nav
                        className="position-absolute start-0 end-0 bg-white shadow border-top"
                        style={{ top: 56, maxHeight: 'calc(100vh - 56px)', overflowY: 'auto' }}
                    >
                        <ul className="nav flex-column p-2 m-0">
                            {links.map((link) => {
                                const isNotifications = link.href === '/notifications';
                                return (
                                    <li className="nav-item" key={link.href}>
                                        <Link
                                            href={link.href}
                                            onClick={() => setMenuOpen(false)}
                                            className={`nav-link d-flex align-items-center justify-content-between py-3 px-3 rounded-3 ${isActive(link.href) ? 'active-nav-link' : 'text-dark'}`}
                                        >
                                            <div className="d-flex align-items-center gap-3">
                                                <i className={`bi ${link.icon} fs-5`} />
                                                <span>{link.label}</span>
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
                            <li className="nav-item px-2 pt-2">
                                <SidebarLogoutButton />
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
                className="dashboard-sidebar bg-white shadow-sm p-3 d-none d-md-flex flex-column flex-shrink-0"
                style={{
                    width: '280px',
                    borderRight: '1px solid #E3EAF3',
                    minHeight: 'calc(100vh - 100px)',
                    position: 'sticky',
                    top: '100px',
                    height: 'calc(100vh - 100px)',
                    overflowY: 'auto',
                }}
            >
                <div className="mb-4 px-3 py-2">
                    <h5 className="m-0 fw-bold" style={{ color: '#1B2978' }}>
                        <i className="bi bi-shield-check me-2" />
                        {ROLE_TITLES[role]}
                    </h5>
                </div>
                <ul className="nav nav-pills flex-column mb-auto">
                    {links.map((link) => {
                        const isNotifications = link.href === '/notifications';
                        return (
                            <li className="nav-item mb-2" key={link.href}>
                                <Link
                                    href={link.href}
                                    className={`nav-link d-flex align-items-center justify-content-between p-3 rounded-3 fw-medium ${isActive(link.href) ? 'active-nav-link' : 'text-dark hover-bg-light'}`}
                                    style={{ gap: '12px', transition: 'all 0.2s' }}
                                >
                                    <div className="d-flex align-items-center gap-3">
                                        <i className={`bi ${link.icon} fs-5`} />
                                        <span>{link.label}</span>
                                    </div>
                                    {isNotifications && unread > 0 && (
                                        <span
                                            className="badge rounded-pill bg-danger"
                                            style={{
                                                fontSize: '11px',
                                                padding: '3px 8px',
                                                fontWeight: 600,
                                            }}
                                        >
                                            {unread > 99 ? '99+' : unread}
                                        </span>
                                    )}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
                <hr className="my-4" />
                <div className="mt-auto">
                    <SidebarLogoutButton />
                </div>
            </div>
            <style jsx global>{`
                .hover-bg-light:hover {
                    background-color: #EDF4FA;
                    color: #1B2978 !important;
                }
                .active-nav-link {
                    background-color: #1B2978;
                    color: #ffffff !important;
                    font-weight: 500 !important;
                }
            `}</style>
        </>
    );
}
