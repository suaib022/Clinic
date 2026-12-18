if (typeof window !== 'undefined') {
  throw new Error('This module cannot be imported from a Client Component module. It should only be used from a Server Component.')
}
import { createClient } from '@supabase/supabase-js'

if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
  throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL')
}
if (!(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY)) {
  throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY')
}

// Create a Supabase admin client using the service role key.
// This client bypasses RLS policies. Do not expose it to the client side.
export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY)!,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
)
