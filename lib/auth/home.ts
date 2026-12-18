/** Where each role lands after login. Lab staff have the 'lab_staff' role (shown as 'technician' in the UI) and work under /lab. */
export function homeFor(role: string | null | undefined): string {
  if (!role) return '/';
  if (role === 'technician' || role === 'lab_staff') return '/lab/dashboard';
  return `/${role}/dashboard`;
}
