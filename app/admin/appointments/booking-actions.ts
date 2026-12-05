'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireRole } from '@/lib/auth/requireRole';
import { adminBook, adminReschedule } from '@/lib/admin/booking';

const withError = (path: string, error: string) => `${path}${path.includes('?') ? '&' : '?'}error=${encodeURIComponent(error)}`;

export async function adminBookAction(formData: FormData) {
  await requireRole(['admin']);
  const patientId = String(formData.get('patient_id') ?? '');
  const doctorId = String(formData.get('doctor_id') ?? '');
  const date = String(formData.get('date') ?? '');
  const startTime = String(formData.get('slot') ?? '');
  const result = await adminBook({ patientId, doctorId, date, startTime });
  if (!result.ok) redirect(withError(`/admin/appointments/new?patient=${patientId}&doctor=${doctorId}&date=${date}`, result.error));
  revalidatePath('/admin/appointments');
  redirect(`/admin/appointments?booked=${encodeURIComponent(result.reference)}`);
}

export async function adminRescheduleAction(formData: FormData) {
  await requireRole(['admin']);
  const appointmentId = String(formData.get('appointment_id') ?? '');
  const doctorId = String(formData.get('doctor_id') ?? '');
  const date = String(formData.get('date') ?? '');
  const startTime = String(formData.get('slot') ?? '');
  const result = await adminReschedule({ appointmentId, doctorId, date, startTime });
  const path = `/admin/appointments/${appointmentId}/reschedule?doctor=${doctorId}&date=${date}`;
  if (!result.ok) redirect(withError(path, result.error));
  revalidatePath('/admin/appointments');
  redirect(`/admin/appointments?rescheduled=${encodeURIComponent(result.reference)}`);
}
