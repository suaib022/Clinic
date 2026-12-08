import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { homeFor } from '@/lib/auth/home'

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // getClaims checks the token's signature here instead of asking the Auth server on every request.
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims.sub

  const pathname = request.nextUrl.pathname;

  // Public pages need no role, so they skip the lookup.
  let role: string | null = null;
  if (userId && /^\/(login|signup|admin|doctor|compounder|patient|lab)(\/|$)/.test(pathname)) {
    // Edge-compatible admin client
    const supabaseAdmin = createSupabaseClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
    )
    const { data: userRecord } = await supabaseAdmin.from('users').select('role').eq('id', userId).single();
    role = userRecord?.role || null;
  }

  // Exclude login routes
  const isAuthRoute = pathname === '/login' || pathname === '/signup';

  if (userId && isAuthRoute) {
    const url = request.nextUrl.clone()
    url.pathname = homeFor(role)
    return NextResponse.redirect(url)
  }

  // Protection maps
  const protectedRoutes = [
    { prefix: '/admin', roles: ['admin'], loginUrl: '/login' },
    { prefix: '/doctor', roles: ['doctor'], loginUrl: '/login' },
    { prefix: '/compounder', roles: ['compounder'], loginUrl: '/login' },
    { prefix: '/patient', roles: ['patient'], loginUrl: '/login' },
    { prefix: '/lab', roles: ['technician'], loginUrl: '/login' },
  ];

  for (const route of protectedRoutes) {
    if ((pathname === route.prefix || pathname.startsWith(`${route.prefix}/`)) && !isAuthRoute) {
      if (!userId) {
        const url = request.nextUrl.clone()
        url.pathname = route.loginUrl
        return NextResponse.redirect(url)
      }
      if (role && !route.roles.includes(role)) {
        const url = request.nextUrl.clone()
        url.pathname = homeFor(role)
        return NextResponse.redirect(url)
      }
      
      // If we reach here, it's an authenticated private route. Prevent caching.
      supabaseResponse.headers.set('Cache-Control', 'no-store, max-age=0, must-revalidate')
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|assets/|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|css|js|woff2?)$).*)',
  ],
}
