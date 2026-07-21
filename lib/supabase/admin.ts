import { createClient } from "@supabase/supabase-js";

// SERVER-ONLY admin client. Uses the service_role key, which bypasses RLS and
// can manage users — it must NEVER be imported into client code or exposed to
// the browser. Only use it inside Server Actions / Route Handlers.
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}
