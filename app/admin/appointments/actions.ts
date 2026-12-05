'use server';
import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { requireRole } from '@/lib/auth/requireRole';

export async function updateAppointmentStatus(formData: FormData) {
    await requireRole(['admin', 'doctor', 'compounder']);
    const id = formData.get('id') as string;
    const status = formData.get('status') as string;
    const supabase = await createClient();
    const { error } = await supabase.from('appointments').update({ status }).eq('id', id);
    if (error) {
        console.error('Update appointment status error:', error);
    }
    revalidatePath('/admin/appointments');
    revalidatePath('/patient/records');
    revalidatePath('/doctor/appointments');
    revalidatePath('/patient/dashboard');
}
