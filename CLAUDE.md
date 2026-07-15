# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Single-page **Virtual Try-On Image Generator**: the user uploads a person image and a garment image; the app merges them into one AI-generated try-on image via an external n8n webhook. Built with Next.js 16 (App Router) + TypeScript + Tailwind CSS v4, styled to match the Filson heritage aesthetic (cream background, bold condensed uppercase display type, thin borders, dashed dividers). Intended for Vercel deployment.

## Setup

Requires `N8N_WEBHOOK_URL` in `.env.local` (git-ignored) — copy `.env.example` and fill it in. Without it, `/api/generate` returns 500.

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

Request flow: **`app/page.tsx` (client) → `POST /api/generate` (server proxy) → n8n webhook → binary image back**.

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

### Styling

Tailwind v4 with tokens in `app/globals.css` (`@theme inline`): colors `cream`, `cream-deep`, `ink`, `muted`; fonts loaded via `next/font/google` in `app/layout.tsx` (Anton → `--font-anton` for display, Inter → `--font-inter` for body). Reusable CSS classes: `.display-type`, `.micro-label`, `.dashed-divider`. The design reference is `Web Frontend.png` (a Filson storefront) in the repo root.
