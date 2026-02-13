import 'server-only';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || '';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!supabaseUrl || !serviceRoleKey) {
    if (process.env.NODE_ENV === 'production') {
        console.warn('Supabase Admin Client: Missing URL or Service Role Key');
    }
}

/**
 * Supabase Admin Client
 * This client uses the Service Role Key and bypasses Row Level Security (RLS).
 * MUST ONLY be used on the server (API routes, Server Actions, etc.).
 */
export const supabaseAdmin = supabaseUrl && serviceRoleKey
    ? createClient(supabaseUrl, serviceRoleKey, {
        auth: {
            autoRefreshToken: false,
            persistSession: false
        }
    })
    : null;
