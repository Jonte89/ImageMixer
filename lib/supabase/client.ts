import { createBrowserClient } from "@supabase/ssr";

// Browser-side Supabase client (uses the public anon/publishable key).
// Safe to expose: row-level security governs all data access.
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
