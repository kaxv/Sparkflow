# Sparkflow (Firebase + Cloudflare Workers Edition)

Full-stack, secure workflow automation web application (similar to Make.com) built with **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS**, **Firebase (Authentication + Cloud Firestore)**, and **Cloudflare Workers** (`@opennextjs/cloudflare`).

## Why Zero `firebase-admin`?
Standard `firebase-admin` relies on Node-only gRPC/HTTP2/crypto packages that fail or bloat bundles on Cloudflare Workers. Sparkflow uses:
- **Client SDK (`firebase` v11)** in the browser for Email/Password Auth and realtime Cloud Firestore `onSnapshot` listeners (`execution_logs` + `workflow_test_listeners`).
- **Pure Web Crypto RS256** (`src/lib/firebase/server-auth.ts`) to verify Firebase ID tokens against Google's public JWKs and mint short-lived OAuth2 tokens from your Service Account (`PKCS#8`).
- **Cloud Firestore REST API v1** (`src/lib/firebase/firestore-rest.ts`) with atomic `updateTransforms` stats increments — zero `node:*` imports, runs natively on Cloudflare Workers and Node.js 20+.
- **AES-256-GCM Credential Encryption** (`src/lib/crypto.ts`) via Web Crypto `crypto.subtle` for Facebook Page Access Tokens and any Admin-defined secret module field.
- **Cloudflare-safe SSRF Guard** (`src/lib/url-guard.ts`) + **Web Streams Meta Graph API v21.0 Video Uploader** (direct `FormData` <= 15 MB, 4 MB resumable chunks > 15 MB, zero `/tmp` writes).

## Quick Setup & Deploy

### 1. Install dependencies (Node.js 20+ / GitHub Codespaces)
```bash
npm install
```

### 2. Firebase Console Setup (`sparkflow-6df30`)
1. Open [Firebase Console](https://console.firebase.google.com) → project **`sparkflow-6df30`**.
2. **Authentication → Sign-in method:** Enable **Email/Password**.
3. **Firestore Database:** Create database (Production mode).
4. **Firestore → Rules:** Paste the contents of `firebase/firestore.rules` and click **Publish**.
5. **Firestore → Indexes:** Deploy `firebase/firestore.indexes.json` via Firebase CLI (`firebase deploy --only firestore`), OR click the auto-generated index link if Firestore logs an index error on first run.
6. **Service Account Credentials (Server-side REST access):**
   - Go to **Project Settings → Service accounts → Generate new private key**.
   - Download the JSON file and keep it private (**NEVER commit it to Git!**).
   - Copy `client_email` → `FIREBASE_CLIENT_EMAIL` and `private_key` → `FIREBASE_PRIVATE_KEY`.

### 3. Local Environment Files (`.env.local` & `.dev.vars`)
- Copy `.env.example` → `.env.local` (for `npm run dev`) and `.env.production.local` (so `NEXT_PUBLIC_*` inline at build time during `npm run deploy`).
- Copy `.dev.vars.example` → `.dev.vars` (for `npm run preview` with Wrangler).
- Generate a 64-hex `ENCRYPTION_KEY`:
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```

### 4. Set Secrets & Deploy on Cloudflare Workers
```bash
npx wrangler login
npx wrangler secret put FIREBASE_CLIENT_EMAIL
npx wrangler secret put FIREBASE_PRIVATE_KEY
npx wrangler secret put ENCRYPTION_KEY
npx wrangler secret put NEXT_PUBLIC_APP_URL
npx wrangler secret put NEXT_PUBLIC_FIREBASE_API_KEY
npx wrangler secret put NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
npx wrangler secret put NEXT_PUBLIC_FIREBASE_PROJECT_ID
npx wrangler secret put NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET
npx wrangler secret put NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
npx wrangler secret put NEXT_PUBLIC_FIREBASE_APP_ID

npm run deploy
```
*(When pasting `FIREBASE_PRIVATE_KEY` into `wrangler secret put`, keep literal `\n` escapes or the PEM line breaks as stored in the JSON file — `server-auth.ts` normalizes both automatically.)*

### 5. First Admin Account & Auto-Seed
- Visit `/login` and **Sign Up** once. Sparkflow automatically seeds `system_settings/global` and the 3 core modules (`webhook_trigger`, `http_downloader`, `facebook_video_uploader`) on first request!
- Open Firebase Console → **Firestore Database → `profiles` → your UID doc** and change `role` from `"user"` to `"admin"` (keep `max_workflows` as `null` for unlimited automations).
- **Logout → Login** to unlock the **Admin Control** sidebar menu (`/admin`, `/admin/modules`, `/admin/users`, `/admin/logs`, `/admin/settings`).

*(Optional)* If you disable public signups in **Admin → System Settings**, Sparkflow blocks new profile creation server-side; for full lock-down, also turn off **Enable create (sign-up)** in Firebase Console → Authentication → Settings → User actions.
