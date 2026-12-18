'use client'

import { useBangla } from './ClinicLanguage'
import { useState } from 'react'

import { createClient } from '@/lib/supabase/client'

export default function SidebarLogoutButton() {
    const bn = useBangla()
    const [isPending, setIsPending] = useState(false)

    const handleLogout = async () => {
        setIsPending(true)
        const supabase = createClient()
        await supabase.auth.signOut({scope:'local'}) // clears client-side state
        const { logout } = await import('@/app/auth/actions')
        await logout() // clears server-side custom cookies
        
        // Use a hard navigation to clear Next.js client router cache and BFCache
        // This ensures the back button cannot show the private page after logout
        window.location.href = '/'
    }

    return (
        <button 
            onClick={handleLogout} 
            disabled={isPending} 
            className="sidebar-logout btn btn-sm btn-light w-100 d-flex align-items-center text-start text-danger rounded-3 fw-medium"
            title="Logout"
            aria-label="Logout"
        >
            <i className="bi bi-box-arrow-right" aria-hidden="true"></i>
            <span className="sidebar-label sidebar-fade">{bn ? 'লগ আউট' : isPending ? 'Logging out...' : 'Logout'}</span>
        </button>
    )
}
