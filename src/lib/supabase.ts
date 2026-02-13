// ============================================================
// Smart Money Dashboard — Supabase Client
// ============================================================

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_ANON_KEY || '';

/**
 * Supabase Public Client (Anon)
 * Uses the ANON_KEY and is restricted by RLS.
 * Safe for use where restricted access is desired.
 */
export const supabase = supabaseUrl && supabaseKey
    ? createClient(supabaseUrl, supabaseKey)
    : null;

export function isSupabaseConfigured(): boolean {
    return !!supabase;
}
