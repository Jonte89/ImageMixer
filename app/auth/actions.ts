"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Result shape returned to the auth forms so they can render inline errors.
export type AuthResult = { error: string } | { message: string };

export async function login(
  _prev: AuthResult | null,
  formData: FormData,
): Promise<AuthResult> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Email and password are required." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return { error: "Invalid email or password." };
  }

  redirect("/");
}

export async function signup(
  _prev: AuthResult | null,
  formData: FormData,
): Promise<AuthResult> {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!name || !email || !password) {
    return { error: "Name, email, and password are all required." };
  }
  if (password.length < 6) {
    return { error: "Password must be at least 6 characters." };
  }

  // Create the user via the admin API with email_confirm: true. This makes the
  // account immediately usable and sends NO confirmation email — sidestepping
  // Supabase's confirmation requirement and its email rate limit entirely.
  // Name goes into user metadata; a DB trigger copies it into the profiles table.
  const admin = createAdminClient();
  const { error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name },
  });

  if (createError) {
    if (/already/i.test(createError.message)) {
      return { error: "An account with this email already exists." };
    }
    return { error: createError.message };
  }

  // Log the new user in right away so they land in the app with a session.
  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (signInError) {
    // Account exists but auto sign-in failed — send them to the login page.
    return { message: "Account created. Please sign in." };
  }

  redirect("/");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
