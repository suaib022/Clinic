export const APPOINTMENT_STATUSES = [
  'hold',
  'scheduled',
  'checked_in',
  'in_consultation',
  'prescription_pending',
  'completed',
  'cancelled',
  'no_show'
] as const;

export type AppointmentStatus = typeof APPOINTMENT_STATUSES[number];

export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  hold: 'On Hold',
  scheduled: 'Scheduled',
  checked_in: 'Checked In',
  in_consultation: 'In Consultation',
  prescription_pending: 'Prescription Pending',
  completed: 'Completed',
  cancelled: 'Cancelled',
  no_show: 'No Show'
};

export const STATUS_BADGE_COLORS: Record<AppointmentStatus, string> = {
  hold: 'bg-warning text-dark',
  scheduled: 'bg-primary',
  checked_in: 'bg-info text-dark',
  in_consultation: 'bg-secondary',
  prescription_pending: 'bg-warning text-dark',
  completed: 'bg-success',
  cancelled: 'bg-danger',
  no_show: 'bg-dark'
};

export const ALLOWED_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  hold: ['scheduled', 'cancelled'],
  scheduled: ['checked_in', 'cancelled', 'no_show'],
  checked_in: ['in_consultation', 'no_show', 'cancelled'],
  in_consultation: ['prescription_pending', 'completed'],
  prescription_pending: ['completed'],
  completed: [],
  cancelled: [],
  no_show: ['scheduled'] // admin only
};

export function getStatusLabel(status: AppointmentStatus | string): string {
  if (status in STATUS_LABELS) {
    return STATUS_LABELS[status as AppointmentStatus];
  }
  return String(status);
}

export function getStatusBadgeColor(status: AppointmentStatus | string): string {
  if (status in STATUS_BADGE_COLORS) {
    return STATUS_BADGE_COLORS[status as AppointmentStatus];
  }
  return 'bg-secondary';
}

/** What an admin can change a booking to. Check-in is only possible on the day of the visit. */
export function adminNextStatuses(from: string, isToday: boolean): AppointmentStatus[] {
  const next = ALLOWED_TRANSITIONS[from as AppointmentStatus] ?? [];
  const all: AppointmentStatus[] = from === 'checked_in' ? ['scheduled', ...next] : next;
  return all.filter((s) => s !== 'checked_in' || isToday);
}

/** dss_* functions report refusals as { ok: false, message } instead of an error. */
export function rpcProblem(res: { data: unknown; error: { message: string } | null }): string | null {
  const d = res.data as { ok?: boolean; message?: string } | null;
  return res.error?.message ?? (d?.ok === false ? d.message ?? 'Not possible.' : null);
}

/** The database function for a status change (it also sets timestamps and the queue log); null = plain update. */
export function statusRpc(from: string, to: string, id: string, isToday: boolean): { fn: string; args: Record<string, string> } | null {
  const reason = 'Changed by admin';
  if (to === 'scheduled') {
    if (from === 'checked_in') return { fn: 'undo_check_in', args: { p_id: id } };
    if (from === 'no_show') return { fn: 'admin_reopen_no_show', args: { p_id: id, p_reason: reason } };
    return null; // hold -> scheduled has no function
  }
  if (to === 'cancelled') return { fn: 'cancel_appointment', args: { p_id: id, p_reason: reason } };
  // The dss_* versions also notify the patient; the no-show text says "today", so only use it for today's visits.
  if (to === 'checked_in') return { fn: 'dss_check_in', args: { p_appointment_id: id, p_request_key: crypto.randomUUID() } };
  if (to === 'no_show') {
    return isToday
      ? { fn: 'dss_mark_no_show', args: { p_appointment_id: id, p_reason: reason, p_request_key: crypto.randomUUID() } }
      : { fn: 'mark_no_show', args: { p_id: id, p_reason: reason } };
  }
  const fn = { in_consultation: 'start_consultation', prescription_pending: 'end_consultation', completed: 'complete_consultation' }[to];
  return fn ? { fn, args: { p_id: id } } : null;
}
