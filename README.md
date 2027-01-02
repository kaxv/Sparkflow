# Sparkflow
1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in your Firebase web config.
3. In Firebase: enable Google sign-in, then `npx firebase-tools deploy --only firestore:rules --project <id>`.
4. `npm run dev`. Deploy with `npm run deploy`.

Admin access needs the custom claim `admin: true` on your user (set it once with the Firebase Admin SDK).

## Cloudflare
- Build command: `npm run build:cf`. Deploy command: `npx wrangler deploy`.
- Add `NEXT_PUBLIC_*` values as **build** variables (also add the API key as a runtime variable).
- Add `FIREBASE_SERVICE_ACCOUNT_JSON` as a **runtime secret**.
- Webhook URL: `POST /api/webhooks/<webhookId>`.
