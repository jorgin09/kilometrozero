import 'server-only'

import { createClient } from '@supabase/supabase-js'

// Se salta RLS: úsalo solo después de comprobar los permisos de quien llama
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  )
}
