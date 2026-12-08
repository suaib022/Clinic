import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { redirect } from 'next/navigation';

export async function requireRole(allowedRoles: string[]) {
    const supabase = await createClient();
    // The id comes from the signed token, so the three lookups can run together.
    const { data: claims } = await supabase.auth.getClaims();
    const userId = claims?.claims.sub;
    if (!userId) {
        redirect('/login');
    }

    const [{ data: { user } }, { data: userRecord }, { data: patient }] = await Promise.all([
        supabase.auth.getUser(),
        supabaseAdmin.from('users').select('role').eq('id', userId).single(),
        allowedRoles.includes('patient')
            ? supabaseAdmin.from('patients').select('id').eq('auth_user_id', userId).single()
            : Promise.resolve({ data: null }),
    ]);

    if (!user) {
        redirect('/login');
    }

    // Staff created with a temporary password must set their own before using any area.
    if (user.user_metadata?.must_change_password === true) redirect('/account/password');

    if (!userRecord || !allowedRoles.includes(userRecord.role)) {
        // Redirect to their own dashboard
        const role = userRecord?.role || 'patient';
        if (role === 'admin') redirect('/admin/dashboard');
        if (role === 'doctor') redirect('/doctor/dashboard');
        if (role === 'compounder') redirect('/compounder/dashboard');
        if (role === 'patient') redirect('/patient/dashboard');
        if (role === 'technician') redirect('/lab/dashboard');
        redirect('/login');
    }

    const patientId = userRecord.role === 'patient' ? patient?.id : null;

    return { user, role: userRecord.role, patientId };
}
