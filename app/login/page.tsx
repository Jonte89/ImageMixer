"use client";

import { useActionState } from "react";
import Link from "next/link";
import { login, type AuthResult } from "@/app/auth/actions";

export default function LoginPage() {
  const [state, formAction, pending] = useActionState<AuthResult | null, FormData>(
    login,
    null,
  );

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-4 sm:px-6">
      <header className="flex flex-col items-center gap-1 py-8 text-center">
        <span className="display-type text-5xl">Filson</span>
        <span className="micro-label text-muted">Virtual Try-On · Since 1897</span>
      </header>

      <hr className="dashed-divider" />

      <section className="py-8">
        <h1 className="display-type mb-6 text-center text-4xl">Sign In</h1>

        <form action={formAction} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="micro-label text-muted">Email</span>
            <input
              type="email"
              name="email"
              required
              autoComplete="email"
              className="border-2 border-ink bg-transparent px-4 py-3 text-sm outline-none focus:bg-cream-deep"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="micro-label text-muted">Password</span>
            <input
              type="password"
              name="password"
              required
              autoComplete="current-password"
              className="border-2 border-ink bg-transparent px-4 py-3 text-sm outline-none focus:bg-cream-deep"
            />
          </label>

          {state && "error" in state && (
            <p className="border-2 border-ink bg-ink px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-cream">
              {state.error}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="mt-2 border-2 border-ink bg-ink px-10 py-4 text-sm font-bold uppercase tracking-[0.18em] text-cream transition-colors enabled:hover:bg-transparent enabled:hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            {pending ? "Signing In…" : "Sign In"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-muted">
          No account?{" "}
          <Link href="/signup" className="font-semibold text-ink underline">
            Create one
          </Link>
        </p>
      </section>
    </div>
  );
}
