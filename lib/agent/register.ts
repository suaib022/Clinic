// Creates a login account (random 6-digit PIN as the password) and the patient profile. Used by the website booking API and Aura.
import { supabaseAdmin } from '@/lib/supabase/admin';

export type NewPatient = { full_name: string; mobile_no: string; email?: string | null; dob?: string; gender?: string } & Record<string, unknown>;

export async function createPatientAccount(p: NewPatient): Promise<{ error: string } | { patientId: string; uhid: string; pin: string; email: string }> {
  const uhid = `UHID${Math.floor(10000000 + Math.random() * 90000000)}`;
  const pin = Math.floor(100000 + Math.random() * 900000).toString();
  const email = p.email || `${uhid.toLowerCase()}@patients.clinic.local`;

  const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
    email, password: pin, email_confirm: true, user_metadata: { full_name: p.full_name },
  });
  if (authError || !authUser.user) return { error: authError?.message || 'Error creating user' };

  const { data: row, error } = await supabaseAdmin.from('patients').insert({ ...p, auth_user_id: authUser.user.id, uhid, email }).select('id').single();
  if (error || !row) {
    await supabaseAdmin.auth.admin.deleteUser(authUser.user.id);
    return { error: error?.message || 'Could not save the patient' };
  }
  return { patientId: row.id, uhid, pin, email };
}
