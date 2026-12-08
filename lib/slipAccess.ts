/** Booking slips and payment receipts: only an admin, or the patient the appointment belongs to. */
export function slipViewer(role: string | null | undefined, userId: string, patientAuthUserId: string | null | undefined): 'admin' | 'patient' | null {
    if (role === 'admin') return 'admin';
    return role === 'patient' && patientAuthUserId === userId ? 'patient' : null;
}
