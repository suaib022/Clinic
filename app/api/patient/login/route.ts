import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { checkRateLimit, logAttempt, clearAttempts } from '@/lib/auth/rateLimit';

export async function POST(request: Request) {
    const { identifier, pin } = await request.json();

    if (typeof identifier !== 'string' || typeof pin !== 'string' || !identifier.trim() || !pin || identifier.length > 254 || pin.length > 256) {
        return NextResponse.json({ error: 'Missing credentials' }, { status: 400 });
    }

    const ip = request.headers.get('x-forwarded-for') || '127.0.0.1';

    // Rate limiting
    const allowed = await checkRateLimit(identifier, ip);
    if (!allowed) {
        return NextResponse.json({ error: 'Too many failed attempts. Try again later.' }, { status: 429 });
    }

    const cleanIdentifier = identifier.trim();
    let candidateEmails: string[] = [];

    const resolveEmails = async (matches: { auth_user_id: string | null; email: string | null }[]) => {
        const emails = new Set<string>();
        const authIds = [...new Set(matches.map(m => m.auth_user_id).filter(Boolean) as string[])];

        if (authIds.length > 0) {
            const { data: authUsers } = await supabaseAdmin
                .from('users')
                .select('email')
                .in('id', authIds);
            for (const u of authUsers || []) {
                if (u.email) emails.add(u.email.toLowerCase());
            }
        }
        for (const m of matches) {
            if (m.email) emails.add(m.email.toLowerCase());
        }
        return [...emails];
    };

    if (cleanIdentifier.includes('@')) {
        candidateEmails.push(cleanIdentifier.toLowerCase());
    } else {
        // 1. Try exact UHID search first (case-insensitive)
        const { data: uhidMatches } = await supabaseAdmin
            .from('patients')
            .select('auth_user_id, email')
            .ilike('uhid', cleanIdentifier)
            .limit(1);

        if (uhidMatches && uhidMatches.length > 0) {
            candidateEmails = await resolveEmails(uhidMatches);
        } else {
            // 2. Try Mobile search with Bangladeshi country code prefixes
            let searchMobile = cleanIdentifier;
            if (/^01[3-9]\d{8}$/.test(cleanIdentifier)) {
                searchMobile = '+88' + cleanIdentifier;
            } else if (/^8801[3-9]\d{8}$/.test(cleanIdentifier)) {
                searchMobile = '+' + cleanIdentifier;
            }

            const { data: mobileMatches } = await supabaseAdmin
                .from('patients')
                .select('auth_user_id, email')
                .or(`mobile_no.eq.${searchMobile},mobile_no.eq.${cleanIdentifier}`);

            if (mobileMatches && mobileMatches.length > 0) {
                candidateEmails = await resolveEmails(mobileMatches);
            }
        }
    }

    if (candidateEmails.length === 0) {
        await logAttempt(identifier, ip);
        return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    // Attempt Supabase Auth login with candidate emails
    const supabase = await createClient();
    let authenticatedUser: import('@supabase/supabase-js').User | null = null;

    for (const email of candidateEmails) {
        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
            email,
            password: pin,
        });

        if (!authError && authData.user) {
            authenticatedUser = authData.user;
            break;
        }
    }

    if (!authenticatedUser) {
        await logAttempt(identifier, ip);
        return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    // Verify role is patient or create missing user record
    const { data: userRecord } = await supabaseAdmin
        .from('users')
        .select('role, is_active')
        .eq('id', authenticatedUser.id)
        .single();

    if (!userRecord) {
        await supabaseAdmin.from('users').insert({
            id: authenticatedUser.id,
            full_name: authenticatedUser.user_metadata?.full_name || 'Patient',
            email: authenticatedUser.email,
            role: 'patient'
        });
    } else if (!userRecord.is_active || userRecord.role !== 'patient') {
        await supabase.auth.signOut();
        return NextResponse.json({ error: 'Access denied' }, { status: 403 });
    }

    // Success
    await clearAttempts(identifier, ip);
    return NextResponse.json({
        success: true,
        user: { id: authenticatedUser.id, role: 'patient' }
    });
}
