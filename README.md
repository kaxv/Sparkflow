# Sparkflow v7.0 — Enterprise Workflow Automation Platform + Super Admin Panel

Built on **Next.js 15**, **TypeScript**, **Tailwind CSS**, **Firebase (Auth + Cloud Firestore)**, and **Cloudflare Workers** (`@opennextjs/cloudflare`).

## Super Admin Panel (`/admin/*` — Strictly Admin-Only)
Isolated behind `role === 'admin'` in `src/app/(app)/admin/layout.tsx`, `src/middleware.ts`, and every `/api/admin/**` route, rendered with its own `AdminShell` (`SUPER ADMIN` badge, distinct from the User Panel). All original admin pages and options are preserved without deletion.

### 6 Core Menu Groups (22 Screens)
1. **Overview & Monitoring:** Admin Dashboard (`/admin`), System Health & Queues with read-only env/secret presence check & connector diagnostics (`/admin/health`), Global Execution Logs with strict secret masking & slide-over inspector (`/admin/logs`).
2. **Users & Limits:** User Management with registration cap, manual verify, force logout, bonus ops, audited impersonation & user drawer (`/admin/users`), Workspaces/Teams (`/admin/workspaces`), All Workflows (`/admin/workflows`), Quotas & Auto-Pause Rules (`/admin/quotas`).
3. **Integrations & Content:** Apps & Module Registry with JSON import, Beta/Maintenance toggles & diagnostics (`/admin/modules`), Global OAuth & Credentials (`/admin/oauth`), Templates Library CMS with blueprint validator (`/admin/templates`), App Requests (`/admin/app-requests`).
4. **Billing & Monetization:** Plans & Pricing (`/admin/plans`), Transactions & Invoices with refunds & PDF view (`/admin/transactions`), Coupons & Promo Codes (`/admin/coupons`).
5. **Communications & Support:** Notifications & Broadcasts (`/admin/broadcasts`), Support Tickets linked to failed runs (`/admin/tickets`), CMS & SEO Settings (`/admin/cms`).
6. **Settings & Security:** General Settings & Branding with Favicon live preview & Maintenance mode (`/admin/general`), System, Registration & Global Email (`/admin/settings`), Internal Admin Roles RBAC (`/admin/roles`), Security & Abuse Control / SSRF (`/admin/security`), Feature Flags (`/admin/feature-flags`), Immutable Admin Audit Logs (`/admin/audit-logs`).

## Cloudflare Workers Deploy
- **Build command:** `npm run build:cf`
- **Deploy command:** `npx wrangler deploy`
- **Runtime Secret:** `FIREBASE_SERVICE_ACCOUNT_JSON` (optional: `ENCRYPTION_KEY`, 64 hex chars).
- **Firestore Rules & Indexes:** Deploy `firebase/firestore.rules` (includes `admin_audit_logs` admin-read-only rule) and `firebase/firestore.indexes.json`.
