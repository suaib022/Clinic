import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import AvatarPicker from '@/components/AvatarPicker';

export const metadata = { title: 'My Profile | Oushodh Clinic' };

// For roles without a profile screen of their own (compounder, lab staff).
export default async function AccountPage() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect('/login');
    const { data: me } = await supabase.from('users').select('full_name, email, avatar_url').eq('id', user.id).maybeSingle();

    return (
        <main className="main pt-5" style={{ backgroundColor: '#F6FAF9', minHeight: '100vh' }}>
            <div className="p-4 p-md-5">
                <h2 className="mb-4" style={{ color: '#08826F' }}>My Profile</h2>
                <div className="card border-0 shadow-sm mx-auto text-center p-4" style={{ maxWidth: 420 }}>
                    <AvatarPicker src={me?.avatar_url} name={me?.full_name ?? 'Me'} />
                    <h4 className="fw-bold mb-1">{me?.full_name}</h4>
                    <p className="text-muted mb-0">{me?.email}</p>
                </div>
            </div>
        </main>
    );
}
