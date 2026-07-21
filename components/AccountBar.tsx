"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { logout } from "@/app/auth/actions";

// Small account strip shown above the app for signed-in users:
// displays their name (from the profiles table) and a sign-out button.
export default function AccountBar() {
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("name")
        .eq("id", user.id)
        .single();

      if (active) setName(profile?.name || user.email || null);
    })();

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="flex items-center justify-end gap-4 py-2 text-[0.6rem] font-semibold uppercase tracking-[0.18em]">
      {name && <span className="text-muted">Hi, {name}</span>}
      <form action={logout}>
        <button
          type="submit"
          className="border border-ink px-3 py-1 uppercase tracking-[0.18em] transition-colors hover:bg-ink hover:text-cream"
        >
          Sign Out
        </button>
      </form>
    </div>
  );
}
