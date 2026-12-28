# Sparkflow v3.0 — Codeless Workflow Automation (Firebase + Cloudflare Workers)

Complete Make.com & n8n-style visual workflow automation platform built with **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS**, **Firebase (Auth + Cloud Firestore)**, and **Cloudflare Workers** (`@opennextjs/cloudflare`).

## Key Capabilities in v3.0
- **Blank Canvas Builder**: Starts empty (no default pre-loaded modules). First ask for **Automation Name**, then pick any module from a compact searchable picker. Click **`+`** to chain unlimited modules!
- **100% Custom Dropdowns**: Zero native browser `<select>` elements anywhere — uses custom accessible `CustomSelect` menus throughout.
- **28 Pre-Built Make.com & n8n Modules** (auto-seeded on first request):
  - **Triggers**: Webhook Trigger (6 types: Custom JSON, Form Data/Multipart, Query Params/GET, Raw Body, Signed Secret, Mailhook), Schedule Trigger, Email/Mailhook Trigger.
  - **HTTP & File Download**: HTTP Request (GET/POST/PUT/PATCH/DELETE + headers/auth/body), HTTP File Downloader with **auto file-extension & type detection** via magic bytes + headers + URL (`.mp4` → Video, `.mp3`/`.wav` → Audio/Song, `.pdf` → PDF Document, `.jpg`/`.png` → Image, `.zip` → Archive).
  - **Flow Control & Codeless Joining**: **Router** (unlimited parallel branches with conditional filters & fallback!), **Switch**, **Filter**, **Split / Iterator**, **Aggregator**, **Set Variable / Transformer**, **Delay**.
  - **Telegram Suite**: Send Message, Send Video, Send Photo, Send Audio/Song, Send Document/PDF, **Smart Auto-Send (by detected file type)**, Send Media Group.
  - **Social Media**: Facebook Pages Video Uploader (Graph API v21.0 + 4 MB resumable chunks), Facebook Text/Photo Post, Instagram Reels/Media Publisher, Pinterest Pin Creator, X Post Creator, Discord Webhook, Slack Webhook, YouTube Video Init.
  - **Email, AI & Productivity**: Email Sender (Resend / Brevo / Webhook), OpenAI-Compatible AI Node (OpenAI/Groq/Workers AI/DeepSeek), Google Sheets Append Row, Notion Page Creator, Airtable Record Creator.
- **1-Click Variable Picker (`{x}`)**: Click on any input field to pick outputs from previous modules with type badges and live test previews.
- **Live Test + Continuous Webhook Listening**: Test single runs right inside the builder OR keep a live Webhook listening continuously so incoming data flows automatically through every module & Router branch.
- **Failure Auto-Pause & Alert System**: Per-workflow or account-default failure alerts via **Telegram**, **Email (Resend/Brevo)**, or **Both**, plus **Auto-Pause on Failure** toggle.
- **Clone / Duplicate & Easy Delete**: 1-click workflow cloning (with fresh webhook URL, paused by default so you can swap Page ID/tokens safely) and inline delete confirmation.
- **Admin JSON Module Creator (`/admin/modules`)**: Paste a single module JSON or array of modules, preview value boxes, and click **Run JSON & Create Module** to register custom modules instantly!

## Cloudflare Build & Deploy Settings
- **Build command**: `npm run build:cf`
- **Deploy command**: `npx wrangler deploy`
- **Runtime Secret**: Add `FIREBASE_SERVICE_ACCOUNT_JSON` (paste full downloaded Firebase Service Account `.json` file as Secret under **Workers & Pages → sparkflow → Settings → Variables and Secrets**).
- Optional: Add `ENCRYPTION_KEY` (64 hex chars) to keep encrypted tokens valid even if you rotate your Service Account key.

## Firebase Console Setup (`sparkflow-6df30`)
1. Enable **Email/Password** under Authentication → Sign-in method.
2. Create **Firestore Database** (Production mode).
3. Publish `firebase/firestore.rules`.
4. Add composite indexes from `firebase/firestore.indexes.json` (the server also includes automatic fallback if indexes are still building).
5. Sign up at `/login`, then promote your account in Firestore → `profiles` → your UID doc: set `role` = `"admin"` (`max_workflows` = `null` for unlimited). Logout → Login to see **Admin Control**.
