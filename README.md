# Sparkflow v4.0 — Complete Make.com & n8n-Style Automation Platform

Built on **Next.js 15**, **TypeScript**, **Tailwind CSS**, **Firebase (Auth + Cloud Firestore)**, and **Cloudflare Workers** (`@opennextjs/cloudflare`).

## Major Features in v4.0
- **2-Step App -> Action Module Picker (53 Modules across 25 Apps)**: Search **Telegram** (9 actions incl. auto-convert `t.me/c/...` links & auto-ignore `thread_id=1`), **Facebook** (5 actions: Video, Reel, Photo, Text/Link, Get Info), **YouTube** (4 actions: Long Video, Shorts `#Shorts`, Update Video, Comment), **Instagram** (4 actions: Reel, Photo, Story, Carousel), **X**, **LinkedIn**, **Pinterest**, **TikTok**, **Threads**, **Reddit**, **Bluesky**, **WhatsApp Cloud API**, **Discord**, **Slack**, **Personal Gmail / Email**, **AI Models**, **Blogger**, **WordPress**, **Google Sheets**, **Notion**, **Airtable**, **HTTP / File Auto-Detect**, **Router / Switch / Filter / Split / Aggregator / Set Variable / Delay**.
- **Unlimited Module Reuse**: No module is ever hidden after you use it once — shows an `"Already used Nx"` badge.
- **Rounded-Square Nodes + Inline Execution**: Make.com / n8n-style `rounded-2xl` module cards! Choosing **Run Existing Data** or **Wait for New Data** runs directly on the canvas (NO popup modal) — **green border all around** on success, **red border all around** on error, with inline output/error viewer.
- **24/7 Live Webhook Catching**: Catches incoming payloads in Live, Test Listen, and Paused modes with last-5 history switcher (`CustomSelect`) and 1-click `Pick Data (N)`.
- **Dedicated Alerts Menu (`/alerts`)**: Send failure alerts via **Telegram** and/or **Personal Gmail** using a **16-character Google App Password** (`cloudflare:sockets` SMTPS port 465) or **Gmail Apps Script HTTPS Relay** (plus Resend/Brevo), with **Send Test** buttons!
- **Full Admin Control**:
  - **General Settings (`/admin/general`)**: Site Name, Tagline, **Favicon URL + Live Preview (Tab, 16px, 32px, 48px)**, Logo URL, Accent, Default Theme, Maintenance Mode.
  - **Users & Reg. Limits (`/admin/users`)**: Set **Max Total Registered Users** (`1` = owner only, etc.), Public Signup toggle, Role, Workflow Limit, Block/Unblock, Delete.
  - **All Workflows (`/admin/workflows`)**, **Module Manager + JSON Auto-Creator (`/admin/modules`)**, **Global Logs + Cleanup (`/admin/logs`)**, **System & Security (`/admin/settings`)** (invite code, allowed email domains, global email provider).
- **ChunkLoadError Recovery**: Auto-recovery listener, `global-error.tsx`, and `no-store` HTML headers in `middleware.ts`.
- **100% Custom Dropdowns**: Zero native `<select>` tags anywhere.

## Cloudflare Workers Setup
- **Build command**: `npm run build:cf`
- **Deploy command**: `npx wrangler deploy`
- **Runtime Secret**: `FIREBASE_SERVICE_ACCOUNT_JSON` (full Firebase Service Account JSON). Optional: `ENCRYPTION_KEY` (64 hex chars).
