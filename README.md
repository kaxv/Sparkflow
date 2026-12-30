# Sparkflow v8.0 — Real-Time Dashboard, Monthly Auto-Cleanup & Z+ IP Security

## Included Features
1. **100% Real-Time User Dashboard (`/dashboard`)**
   - Live Firestore `onSnapshot` sync (zero dummy data).
   - Exact **MB Data Transfer** calculation for the current month (`YYYY-MM`) across all automation scenarios.
   - Live counts: **Active**, **Paused**, **Failed (24h & total)**, **Total Runs**.
   - Auto-updating trend chart built purely from real `execution_logs`.

2. **Automatic Monthly Reset & Old Data Deletion (`/api/cron/monthly-reset`)**
   - Aggregates monthly MB transfer & ops usage per user.
   - Automatically deletes `execution_logs` from previous months (`< YYYY-MM-01T00:00:00.000Z`).
   - Can be triggered daily via **cron-job.org** or **Cloudflare Cron Trigger**.

3. **Z+ Login Security & Automatic IP Blocking**
   - Tracks failed login attempts & suspicious activity per IP in Firestore (`ip_attempts`, `blocked_ips`, `security_events`).
   - Auto-blocks any IP after 5 failed attempts in 15 minutes (or instant block on brute-force/injection attempts).
   - Checked in `src/middleware.ts` and `POST /api/auth/session`.
   - Admin can view & unblock IPs in `/admin/security`.

4. **Zero Dummy Data (User + Admin + Members)**
   - `admin-seed.ts` and `workspace-seed.ts` have zero fake `SEED_*` records.
   - Real Team Members API (`/api/admin/members`) reads directly from Firestore `profiles`.

5. **Direct Token Storage Mode (`src/lib/token-mode.ts`)**
   - Includes a configurable `ENCRYPT_TOKENS=false` option as requested so API keys/tokens are stored directly in Firestore without `enc:v1:` wrapping (protected by strict Firestore rules + Admin-only access + IP blocking).
   - **Security Note:** Keeping tokens unencrypted is risky if database access is ever exposed; you can re-enable encryption anytime by setting `ENCRYPT_TOKENS=true`.
