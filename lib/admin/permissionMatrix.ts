// Who can open each area, taken from the route guards (requireRole) in the code.
// Documentation for admins: changing these means changing the code, not this table.
export const PERMISSION_ROLES = ['admin', 'doctor', 'compounder', 'technician', 'patient'] as const;

export const PERMISSION_AREAS: { area: string; roles: string[] }[] = [
  { area: 'Admin dashboard, patients, departments, appointments, doctors (the page redirects anyone who is not an admin)', roles: ['admin'] },
  { area: 'Billing & payments, reports, audit logs, lab monitor, users & roles', roles: ['admin'] },
  { area: 'Queue board, queue reports, queue settings, feedback', roles: ['admin'] },
  { area: 'Doctor dashboard, own appointments and schedule', roles: ['doctor', 'admin'] },
  { area: 'Doctor leave requests and profile', roles: ['doctor', 'admin', 'compounder'] },
  { area: 'Doctor patient records and live queue', roles: ['doctor'] },
  { area: 'Compounder dashboard, bookings, walk-ins and queue', roles: ['compounder'] },
  { area: 'Lab dashboard, lab queue, lab reports and registration', roles: ['technician'] },
  { area: 'Patient dashboard, booking, appointments and records', roles: ['patient'] },
];
