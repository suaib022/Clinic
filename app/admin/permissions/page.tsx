import React from 'react';
import { redirect } from 'next/navigation';
import { requireRole } from '@/lib/auth/requireRole';
import { AdminPage, DataTableCard, StatusBadge } from '@/components/admin/ui';
import { PERMISSION_ROLES, PERMISSION_AREAS } from '@/lib/admin/permissionMatrix';

export default async function AdminPermissions() {
  const { role } = await requireRole(['admin']);
  if (role !== 'admin') redirect('/login');

  return (
    <AdminPage
      title="Permissions"
      subtitle="Which role can open each area. This reflects the route guards in the code and is read-only."
      actions={<a className="btn admin-btn-ghost" href="/admin/users">Users & roles</a>}
    >
      <DataTableCard>
        <div className="table-responsive">
          <table className="table align-middle admin-table">
            <thead>
              <tr>
                <th>Area</th>
                {PERMISSION_ROLES.map((r) => <th key={r} className="text-center text-capitalize">{r}</th>)}
              </tr>
            </thead>
            <tbody>
              {PERMISSION_AREAS.map((a) => (
                <tr key={a.area}>
                  <td className="fw-medium">{a.area}</td>
                  {PERMISSION_ROLES.map((r) => (
                    <td key={r} className="text-center">
                      {a.roles.includes(r) ? <StatusBadge status="approved" /> : <span className="text-muted">—</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DataTableCard>
      <p className="admin-hint">Staff with role "staff", "nurse", "pharmacist" or "receptionist" have no dedicated area yet.</p>
    </AdminPage>
  );
}
