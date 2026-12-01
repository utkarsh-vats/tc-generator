// /lib/supabase.ts

import { createClient, SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | undefined;

// Created on first use (not at import) so prerendering doesn't need the env vars
export function getSupabase(): SupabaseClient {
    if (!client) {
        const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
        if (!url || !key) {
            throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local");
        }
        client = createClient(url, key);
    }
    return client;
}
