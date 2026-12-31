# Sparkflow Super Admin Panel v9 — Complete 22 Screens + Auto-Collection Engine

## Key Upgrades
- **ALL 6 Core Menu Groups (22 Screens + `/admin/general` & `/admin/rbac` aliases):**
  1. Overview & Monitoring: `/admin`, `/admin/health`, `/admin/logs`
  2. Users & Limits: `/admin/users`, `/admin/workspaces`, `/admin/workflows`, `/admin/quotas`
  3. Integrations & Content: `/admin/modules` (Visual Add/Edit + Field Schema Builder + JSON Import/Export), `/admin/oauth`, `/admin/templates`, `/admin/app-requests`
  4. Billing & Monetization: `/admin/plans`, `/admin/transactions`, `/admin/coupons`
  5. Communications & Support: `/admin/broadcasts`, `/admin/tickets`, `/admin/cms`
  6. Settings & Security: `/admin/settings` (+ `/admin/general`), `/admin/staff` (+ `/admin/rbac`), `/admin/security`, `/admin/flags`, `/admin/audit`
- **Auto-Create Missing Firestore Collections:**
  - `src/lib/admin-firestore.ts` automatically creates missing admin collections (`_meta` marker doc, filtered out of all UI tables so zero dummy rows appear) and config docs (`system_settings/global`, `admin_cms/config`, `admin_security/config`) whenever a section is opened or saved.
  - One-click **Init All Collections** button in the sidebar footer, Dashboard, General Settings, and System Health (`/admin/health`).
  - Core user-facing collections (`profiles`, `workflows`, `execution_logs`, `modules`, `webhooks`, `transactions`) are never polluted with `_meta` marker docs; they are tracked cleanly in `admin_collections_registry`.
- **Zero Dummy Data & Full CRUD:** Every table starts empty until real Firestore records exist, with Add / Edit / Delete modals on every section.
- **Cloudflare Workers RSC & TypeScript Safety:**
  - All 24 server `page.tsx` routes are zero-prop auth guards (eliminates `fromJSON` / `resolveAll` Flight crashes).
  - Full `AdminContextValue` compatibility (`setMaintenanceMode`, `setGlobalCronPaused`, `hasPerm`, `recordAudit`, `pushToast`, `updateAdminState`, `health`, `refreshHealth`, `impersonationTarget`, `commandOpen`).
  - Safe record accessors (`strField`, `numField`, `asRec`) avoid `Property 'plan' does not exist on type 'Profile'` and `Cannot read properties of undefined (reading 'autoPausedWorkflows')`.

## Deploy Command
```bash
rm -rf .next .open-next && npm run build:cf
```
