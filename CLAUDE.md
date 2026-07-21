# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

**Virtual Try-On Image Generator**: the user uploads a person image and a garment image; the app merges them into one AI-generated try-on image via an external n8n webhook. Access is gated behind **Supabase email/password authentication** — users sign up (name, email, password) and log in before reaching the generator. Built with Next.js 16 (App Router) + TypeScript + Tailwind CSS v4, styled to match the Filson heritage aesthetic (cream background, bold condensed uppercase display type, thin borders, dashed dividers). Deployed on Vercel (`image-mixer-rose.vercel.app`).

## Setup

Copy `.env.example` to `.env.local` (git-ignored) and fill in:

- `N8N_WEBHOOK_URL` — the AI try-on webhook. Missing → `/api/generate` returns 500.
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` — public Supabase values (browser-exposed; RLS protects data). Missing → **every route 500s**, because `proxy.ts` builds a Supabase client on each request.
- `SUPABASE_SERVICE_ROLE_KEY` — **server-only** secret used only in `app/auth/actions.ts` to create confirmed users at signup. Never expose to the browser or commit it. Missing → signup 500s.

The same three Supabase vars must also be set in the Vercel project (Production/Preview/Development) — do it with `vercel env add <NAME> <env>`. A build can succeed without them and still 500 at runtime.

## Commands

```bash
npm run dev      # Start dev server (Turbopack) at http://localhost:3000
npm run build    # Production build — also runs the TypeScript type-check
npm run start    # Serve the production build
npm run lint     # next lint
```

There is no test suite. To verify end-to-end, run `npm run dev` and either use the UI or exercise the API directly:

```bash
# Full generation (~25s+, hits the live n8n webhook, returns a JPEG)
curl -s -X POST -F "image1=@Coo.jpg" -F "image2=@leather jacket.jpg" \
  http://localhost:3000/api/generate -o result.jpg -w "%{http_code}\n"

# Validation path (no webhook call) — returns 400 JSON
curl -s -X POST http://localhost:3000/api/generate
```

The repo root contains test assets usable as uploads: `Coo.jpg`, `beanie.jpg`, `leather jacket.jpg`.

## Architecture

Request flow: **`app/page.tsx` (client) → `POST /api/generate` (server proxy) → n8n webhook → binary image back**. All of it sits behind auth: `proxy.ts` redirects unauthenticated requests to `/login` before any page or API route runs.

### Authentication (Supabase)

Email/password auth via `@supabase/ssr` + `@supabase/supabase-js`. Cookie-based sessions; no third-party auth UI.

- **`proxy.ts`** (repo root) — Next.js 16's renamed middleware (was `middleware.ts`; the `proxy` export name and filename are required — Next 16 deprecated `middleware`). Runs on every matched request via `updateSession` in `lib/supabase/middleware.ts`: refreshes the session cookies **and** enforces access — unauthenticated users hitting anything outside `PUBLIC_PATHS` (`/login`, `/signup`, `/auth`) are redirected to `/login`; already-authenticated users on `/login`|`/signup` are sent to `/`. **You must call `supabase.auth.getUser()` there** — that call is what refreshes the session; removing it breaks auth.

- **`lib/supabase/{client,server,admin}.ts`** — three clients, do not mix them:
  - `client.ts` — browser client (anon key). Used by client components (e.g. `AccountBar`).
  - `server.ts` — server client wired to Next's cookie store. Used in Server Actions / Route Handlers.
  - `admin.ts` — **server-only** client with the `service_role` key; bypasses RLS. Only imported by `app/auth/actions.ts`. Never import into client code.

- **`app/auth/actions.ts`** (`"use server"`) — `login` / `signup` / `logout` Server Actions. **Signup deliberately uses the admin API** (`admin.auth.admin.createUser({ email_confirm: true })`) instead of `supabase.auth.signUp()` — this creates an already-confirmed user and sends **no** email, sidestepping Supabase's email-confirmation requirement and its low email rate limit. It then signs the user in with the server client to establish a session, and `redirect("/")`. So email confirmation being on/off in the Supabase dashboard is irrelevant to this flow.

- **`app/login/page.tsx`, `app/signup/page.tsx`** — client components using `useActionState` against the auth actions; Filson-styled. Signup collects name + email + password.

- **`components/AccountBar.tsx`** (`"use client"`) — top strip on `app/page.tsx`; fetches the user + `profiles.name` via the browser client and renders "Hi, {name}" + a Sign Out button (posts to the `logout` action).

- **`app/api/generate/route.ts`** also re-checks `getUser()` and returns **401** if there's no session (defense in depth beyond `proxy.ts`).

- **Database** — a `public.profiles` table (`id` → `auth.users`, `name`, `email`, timestamps) with RLS (users read/update only their own row). A `SECURITY DEFINER` trigger `on_auth_user_created` on `auth.users` auto-inserts a profile on signup, reading `name` from `raw_user_meta_data`. `EXECUTE` on the trigger functions is revoked from `anon`/`authenticated` so they aren't callable as REST RPCs. Migrations were applied via the Supabase MCP, not stored in-repo.

- **`app/page.tsx`** (`"use client"`) — owns all app state (`image1`, `image2` as `File | null`; `resultImage` as a Blob object URL; `isLoading`; `error`) and the `handleGenerate` logic. It POSTs `multipart/form-data` to the internal proxy, not the webhook directly.

- **`app/api/generate/route.ts`** — the reason a server proxy exists: it avoids browser CORS against the n8n host and keeps the webhook URL out of the client bundle. It re-builds the `FormData`, forwards to the webhook, validates the upstream response is actually `image/*` (guards against the webhook returning an HTML/JSON error page), and streams the bytes back. Errors are returned as JSON `{ error }` with an appropriate (generic — no upstream detail) status; the client surfaces `data.error` to the user. The webhook URL comes **only** from the `N8N_WEBHOOK_URL` env var (no hardcoded fallback) — a missing var returns 500. It also enforces server-side validation via `lib/upload.ts`, a request-size guard, `redirect: "error"` on the upstream fetch, and a 405 on non-POST.

- **`lib/upload.ts`** — single source of truth for upload rules (allowed MIME types + extensions, 10 MB size cap, `validateImageFile`). Imported by **both** `UploadZone` (client UX) and the API route (authoritative check). Change rules here, not in either consumer.

- **`components/UploadZone.tsx`** — reusable drag-and-drop + click file input with thumbnail preview and type validation. Used twice (Person / Garment).

- **`components/ResultPanel.tsx`** — renders exactly one of: loading spinner / result image / error box / empty placeholder.

### Conventions to preserve

- **Blob URL lifecycle is manual.** Every `URL.createObjectURL` must be paired with a `URL.revokeObjectURL` to avoid leaks: `UploadZone` revokes its preview in a `useEffect` cleanup; `page.tsx` revokes the previous `resultImage` before replacing it and revokes on unmount via a ref. Follow this pattern for any new object URLs.
- **Never set `Content-Type` manually** on the `fetch`/upload — the browser sets the multipart boundary. Both the client and proxy rely on this.
- **120s timeout** via `AbortController` on both the client `fetch` and the proxy's upstream `fetch`, because AI generation is slow. `AbortError` is handled as a distinct "timed out" message.
- **Path alias:** `@/*` maps to the repo root (e.g. `@/components/UploadZone`).
- **The `service_role` key is server-only.** Only `lib/supabase/admin.ts` (imported solely by `app/auth/actions.ts`) may use it. Never import `admin.ts` from a client component and never expose the key to the browser.
- **`upload.ts`-style single-source rule applies to upload logic; auth access rules live in one place too:** `PUBLIC_PATHS` in `lib/supabase/middleware.ts`. Add new unauthenticated routes there, not with ad-hoc checks.

### Styling

Tailwind v4 with tokens in `app/globals.css` (`@theme inline`): colors `cream`, `cream-deep`, `ink`, `muted`; fonts loaded via `next/font/google` in `app/layout.tsx` (Anton → `--font-anton` for display, Inter → `--font-inter` for body). Reusable CSS classes: `.display-type`, `.micro-label`, `.dashed-divider`. The design reference is `Web Frontend.png` (a Filson storefront) in the repo root.
