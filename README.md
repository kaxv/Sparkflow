# Sparkflow v6.0 — Enterprise Visual Workflow Automation Platform

Built on **Next.js 15**, **TypeScript**, **Tailwind CSS**, **Firebase (Auth + Cloud Firestore)**, and **Cloudflare Workers** (`@opennextjs/cloudflare`).

## What's Included in v6.0
- **Full Enterprise User Panel (Make.com / Integromat Style):**
  - **Collapsible Left Sidebar** (`260px` / `72px` icon rail, auto-minimises in full-screen Canvas mode) with Workspace Switcher, notification badges, sticky quota card, Profile & Security, and Help & Support.
  - **Sticky Top Header (64px):** Breadcrumb, Global Command Search (`Ctrl+K` / `Cmd+K`), Notifications dropdown (`Mark all read`), Theme toggle (Light/Dark/System), Help modal, and `+ Create scenario` CTA.
  - **Complete Route Suite:** `/dashboard`, `/scenarios`, `/scenarios/[id]/edit`, `/templates`, `/apps`, `/connections`, `/webhooks`, `/vault`, `/data-stores`, `/data-structures`, `/devices`, `/history`, `/incomplete-executions`, `/audit-logs`, `/team`, `/billing`, `/developers`, `/alerts`, `/settings`, and `/admin/*`.
- **Visual Scenario Builder Upgrades:**
  - Mandatory **Automation Name + Purpose** gate before adding modules.
  - **Name-First Webhook Flow:** Choosing Webhook asks for a name (or pick an existing created webhook), then displays a header bar with **Custom Dropdown** (only user-created webhooks), **Edit**, **+ Add**, Webhook URL, **Detect New Data** (auto-refreshing via Firestore `onSnapshot` + 2.5s polling — zero page reload), and **Save Data** (pins sample payload for downstream mapping).
  - **Free-Form Draggable Canvas & Elastic Wires:** Move any module or Router socket anywhere with curved SVG elastic Bezier wires.
  - **External Router Branches:** Adding a Router spawns **2 external elastic wires** ending in draggable `+ Add Module` sockets (never boxed inside the Router card).
  - **Wire Midpoint `+` Popup (English):** Clicking `+` between two connected modules shows two separate options: **`Add a module`** and **`Unlink`** (with re-link support + Undo/Redo).
  - **Adjacent Popups:** Module Settings opens beside the clicked node (auto-flips left/right), and **Pick Data** (with built-in functions strip) opens right beside Settings.
  - **Bottom Action Toolbar:** `Run once`, Schedule selector, `ON/OFF` switch, Settings, Blueprint Import/Export, Notes, and Execution Inspector drawer.
- **Backend & Stability (76 Modules):**
  - 53 core + 23 extra modules (`extra-modules.ts` / `extra-handlers.ts`: RSS, JSON Extractor, Text/Regex, Safe Math, Date/Time IST, Crypto/Hash/HMAC/Base64, QR, TinyURL, Firestore Dedup, Merge, Fallback, Stop, Webhook Summary, Telegram Forward/Poll/Pin, Gemini, Groq, Cloudflare AI, Supabase, YouTube Stats, Facebook Comment, Instagram Insights).
  - TypeScript 5.9 `magicBytes: Uint8Array` fix, `fsBatchCommit()` (`seeded_modules_v6`), `oauthInFlight` deduplication, per-step Retry / Ignore / Resume / Rollback / Notes, and 100% custom dropdowns (zero native `<select>` tags).

## Cloudflare Workers Deploy
- **Build command:** `npm run build:cf`
- **Deploy command:** `npx wrangler deploy`
- **Runtime Secret:** `FIREBASE_SERVICE_ACCOUNT_JSON` (optional: `ENCRYPTION_KEY`, 64 hex chars).
- **Firestore Rules & Indexes:** Deploy `firebase/firestore.rules` and `firebase/firestore.indexes.json` via Firebase CLI or Console.
