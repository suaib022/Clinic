'use server';

import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';
import { requireRole } from '@/lib/auth/requireRole';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { createClient as createAnonClient } from '@supabase/supabase-js';

export async function updateProfile(formData: FormData) {
    if (process.env.NEXT_PUBLIC_DEMO_MODE === '1') return {error:'Profile changes are disabled in the public demo.'};
    const { user: { id: staffSession } } = await requireRole(['admin', 'doctor', 'compounder']);
    
    if (!staffSession) {
        return { error: 'Not authenticated' };
    }

    const fullName = String(formData.get('full_name') ?? '').trim();
    const consultationFee = String(formData.get('consultation_fee') ?? '').trim();
    const fee = Number(consultationFee);
    if (fullName.length < 2 || fullName.length > 100) return { error: 'Name must be 2–100 characters' };
    if (consultationFee && (!Number.isFinite(fee) || fee < 0 || fee > 100000)) return { error: 'Fee must be between 0 and 100000' };

    const supabase = await createClient();

    // The sign-in email lives in Supabase Auth and is not changed from this screen.
    const { error: userError } = await supabase.from('users').update({ full_name: fullName }).eq('id', staffSession);
    if (userError) return { error: userError.message };

    if (consultationFee) {
        // RLS silently ignores a doctor's update of their own row; the id is the signed-in user's.
        const { data, error: doctorError } = await supabaseAdmin
            .from('doctors').update({ consultation_fee: fee }).eq('id', staffSession).select('id');
        if (doctorError || !data?.length) return { error: 'Could not save the fee' };
    }

    revalidatePath('/doctor/profile');
    return { success: true };
}

export async function changePin(formData: FormData) {
    if (process.env.NEXT_PUBLIC_DEMO_MODE === '1') return {error:'Profile changes are disabled in the public demo.'};
    const { user: { id: staffSession } } = await requireRole(['admin', 'doctor', 'compounder']);
    
    if (!staffSession) {
        return { error: 'Not authenticated' };
    }

    const currentPin = formData.get('current_pin') as string;
    const newPin = formData.get('new_pin') as string;
    const confirmPin = formData.get('confirm_pin') as string;

    if (newPin !== confirmPin) {
        return { error: 'New PINs do not match' };
    }
    
    if (newPin.length < 6) {
        return { error: 'PIN must be at least 6 characters long' };
    }

    // The PIN is the Supabase Auth password. Check the current one with a separate client so this session is untouched.
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const check = createAnonClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)!, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error: verifyError } = await check.auth.signInWithPassword({ email: user!.email!, password: currentPin });
    if (verifyError) {
        return { error: 'Current PIN is incorrect' };
    }

    const { error: updateError } = await supabase.auth.updateUser({ password: newPin });
    if (updateError) {
        return { error: updateError.message };
    }

    return { success: true };
}
