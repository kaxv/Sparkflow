# Sparkflow (Cloudflare Workers Edition)

Full-stack, secure workflow automation web application (similar to Make.com) built with **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS**, **Supabase (Auth + PostgreSQL + Realtime)**, and **Cloudflare Workers** (`@opennextjs/cloudflare`).

## Hosting: Cloudflare Workers (Not Vercel)
- Uses **`@opennextjs/cloudflare`** + **`wrangler`** with `nodejs_compat`.
- **Zero `/tmp` disk writes**: `src/app/api/webhook/[id]/route.ts` streams incoming media directly with Web `ReadableStream`.
  - Files <= 15 MB (or unknown `Content-Length`, capped at 45 MB): buffered safely into a Web `Blob` and uploaded via `FormData` to Meta Graph API v21.0.
  - Files > 15 MB with `Content-Length` header: streamed directly in **4 MB chunks** via Meta's **Resumable Video Upload API** (`upload_phase=start` / `transfer` / `finish`) so Worker memory stays low (within the 128 MB isolate RAM limit).
- **Web Crypto AES-256-GCM**: `src/lib/crypto.ts` uses native `globalThis.crypto.subtle` (same `enc:v1:` format, zero `node:crypto` dependency).
- **Cloudflare-safe SSRF Guard**: `src/lib/url-guard.ts` blocks private/loopback IPv4/IPv6 literals and resolves hostnames via Cloudflare DoH (`https://cloudflare-dns.com/dns-query`) instead of `node:dns/promises`.

## Quick Setup & Deploy to Cloudflare Workers

1. **Install dependencies (Node.js 20+):**
   ```bash
   npm install
   ```
   *(If npm asks to update OpenNext/Wrangler versions, run `npm install -D @opennextjs/cloudflare wrangler`.)*

2. **Supabase Setup:**
   - Create a Supabase project and run `supabase/schema.sql` in **SQL Editor**.
   - Ensure Email/Password Auth provider is enabled.

3. **Local Testing Environment (`.dev.vars` & `.env.local`):**
   - Copy `.env.example` to `.env.local` (for `next dev`) and `.dev.vars.example` to `.dev.vars` (for `wrangler` / `npm run preview`).
   - Generate a 64-hex `ENCRYPTION_KEY`:
     ```bash
     node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
     ```
   - Never commit `.env.local` or `.dev.vars` to Git!

4. **Set Production Secrets on Cloudflare Workers:**
   ```bash
   npx wrangler login
   npx wrangler secret put NEXT_PUBLIC_SUPABASE_URL
   npx wrangler secret put NEXT_PUBLIC_SUPABASE_ANON_KEY
   npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
   npx wrangler secret put ENCRYPTION_KEY
   npx wrangler secret put NEXT_PUBLIC_APP_URL
   ```
   *Note:* `NEXT_PUBLIC_*` values are also inlined at build time by Next.js, so export them in your shell or `.env.production.local` before running `npm run deploy` (and never commit `.env.production.local`).

5. **Build & Deploy to Cloudflare Workers:**
   ```bash
   npm run deploy
   ```
   Or preview locally with Workerd first:
   ```bash
   npm run preview
   ```

6. **Promote First Admin:**
   Sign up on `/login`, then run in Supabase SQL Editor:
   ```sql
   update public.profiles set role = 'admin', max_workflows = null where email = 'YOUR_EMAIL@gmail.com';
   ```

## Cloudflare Plan Notes
- Free Workers tier has strict CPU-time limits per request (typically ~10 ms CPU; network I/O wait does not count as CPU time). For heavy traffic or large resumable uploads (>100 MB), the Workers Paid plan is generally recommended.
