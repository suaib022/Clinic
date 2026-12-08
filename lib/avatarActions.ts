'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { avatarError } from '@/lib/avatar';

/** Sets the signed-in user's own photo. */
export async function saveAvatar(dataUrl: string): Promise<{ error?: string }> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: 'Please sign in again' };
    const problem = avatarError(dataUrl);
    if (problem) return { error: problem };

    const { data, error } = await supabaseAdmin.from('users').update({ avatar_url: dataUrl }).eq('id', user.id).select('id');
    if (error || !data?.length) return { error: 'Could not save the photo' };
    // The public doctor pages read their picture from this table.
    await supabaseAdmin.from('legacy_doctors').update({ image_url: dataUrl }).eq('user_id', user.id);
    revalidatePath('/', 'layout');
    return {};
}
