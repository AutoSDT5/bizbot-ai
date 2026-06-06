// ============================================================
// BizBot Ai — Supabase Service Role Admin Client
// ============================================================
// For use in webhooks, admin APIs, and server-side operations
// that need to bypass RLS.
// ============================================================

import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/types/database'

/**
 * Create a Supabase admin client with the service role key.
 * Bypasses RLS — only use in trusted server contexts.
 */
export function getSupabaseAdmin() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl) throw new Error('NEXT_PUBLIC_SUPABASE_URL is not set')
  if (!serviceRoleKey) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set')

  return createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}