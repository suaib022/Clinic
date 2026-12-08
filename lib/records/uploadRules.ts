const VISIT_DONE = ['completed', 'prescription_pending'];
// Staff access ends with the visit (the database enforces the same in visit_is_active).
const VISIT_CLOSED = ['completed', 'cancelled', 'no_show'];

/** Who may attach a prescription to a visit. Returns the reason when refused. */
export function prescriptionUploadError(
    by: { role: string; userId?: string; assignedDoctorId?: string | null },
    visit?: { doctor_id?: string | null; status?: string | null },
): string | null {
    // Patients may also keep outside prescriptions that belong to no visit here.
    if (by.role === 'patient') {
        return visit && !VISIT_DONE.includes(visit.status ?? '') ? 'You can add a prescription to this visit only after it is done.' : null;
    }
    const doctorId = by.role === 'doctor' ? by.userId : by.role === 'compounder' ? by.assignedDoctorId : null;
    if (VISIT_CLOSED.includes(visit?.status ?? '')) return 'This visit is closed, so staff can no longer upload to it.';
    return doctorId && visit?.doctor_id === doctorId ? null : 'Only the doctor of this visit, or their compounder, can upload its prescription. Select that visit.';
}
