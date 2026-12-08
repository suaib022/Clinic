import { createClient } from '@/lib/supabase/server';

// Called with sendBeacon when a staff member leaves a patient profile. The database checks the caller owns the view.
export async function POST(request: Request) {
    const id = await request.text();
    const supabase = await createClient();
    const { error } = await supabase.rpc('end_patient_view', { p_log: id });
    return new Response(null, { status: error ? 400 : 204 });
}
