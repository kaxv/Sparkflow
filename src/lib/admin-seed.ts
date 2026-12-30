import type {
  AdminAppRequest,
  AdminAuditEntry,
  AdminBroadcastBanner,
  AdminCmsConfig,
  AdminConnectorMeta,
  AdminCoupon,
  AdminFeatureFlag,
  AdminNotificationTemplate,
  AdminOAuthProvider,
  AdminPermission,
  AdminPlanTier,
  AdminQuotaRule,
  AdminSecurityConfig,
  AdminStaffMember,
  AdminSupportTicket,
  AdminTemplateCmsItem,
  AdminTransaction,
  AdminWorkspaceRecord,
  InternalAdminRole,
} from './admin-types';

export const ROLE_LABELS: Record<InternalAdminRole, string> = {
  super_admin: 'Super Admin',
  support: 'Support Agent',
  billing: 'Billing Manager',
  content: 'Content Manager',
};

export const ROLE_PERMISSIONS: Record<InternalAdminRole, AdminPermission[]> = {
  super_admin: [
    'overview.view', 'health.view', 'health.control', 'logs.view', 'logs.delete',
    'users.view', 'users.edit', 'users.ban', 'users.impersonate',
    'workspaces.manage', 'quotas.manage', 'modules.manage', 'oauth.manage',
    'templates.manage', 'requests.manage', 'plans.manage', 'transactions.view',
    'transactions.refund', 'coupons.manage', 'broadcasts.manage', 'tickets.manage',
    'cms.manage', 'settings.manage', 'rbac.manage', 'security.manage',
    'flags.manage', 'audit.view',
  ],
  support: [
    'overview.view', 'health.view', 'logs.view',
    'users.view', 'users.edit', 'users.impersonate',
    'workspaces.manage', 'tickets.manage', 'requests.manage', 'broadcasts.manage', 'audit.view',
  ],
  billing: [
    'overview.view', 'users.view', 'quotas.manage',
    'plans.manage', 'transactions.view', 'transactions.refund', 'coupons.manage', 'audit.view',
  ],
  content: [
    'overview.view', 'modules.manage', 'templates.manage',
    'requests.manage', 'broadcasts.manage', 'cms.manage', 'flags.manage',
  ],
};

export const SEED_ADMIN_WORKSPACES: AdminWorkspaceRecord[] = [
  { id: 'ws_adm_1', name: 'Sparkflow Core Ops', ownerName: 'Pushpendra Singh', ownerEmail: 'owner@sparkflow.app', plan: 'Pro', membersCount: 4, activeScenarios: 12, storageUsedMb: 18.4, storageLimitMb: 250, opsUsed: 14280, opsLimit: 20000, status: 'Active', createdAt: '2026-08-12' },
  { id: 'ws_adm_2', name: 'Stateside Chronicle Automation', ownerName: 'Media Desk', ownerEmail: 'media@example.com', plan: 'Team', membersCount: 6, activeScenarios: 9, storageUsedMb: 64.2, storageLimitMb: 500, opsUsed: 38120, opsLimit: 50000, status: 'Active', createdAt: '2026-09-20' },
  { id: 'ws_adm_3', name: 'Bot Loop Sandbox', ownerName: 'Trial Runner', ownerEmail: 'sandbox@example.com', plan: 'Free', membersCount: 1, activeScenarios: 0, storageUsedMb: 4.1, storageLimitMb: 50, opsUsed: 980, opsLimit: 1000, status: 'Paused', createdAt: '2026-12-01' },
  { id: 'ws_adm_4', name: 'Agency Social Hub', ownerName: 'Ananya Verma', ownerEmail: 'ananya@example.com', plan: 'Enterprise', membersCount: 14, activeScenarios: 28, storageUsedMb: 192.0, storageLimitMb: 2048, opsUsed: 84200, opsLimit: 150000, status: 'Active', createdAt: '2026-10-05' },
];

export const SEED_ADMIN_QUOTAS: AdminQuotaRule[] = [
  { id: 'q_free', scopeType: 'plan', scopeName: 'Free', monthlyOps: 1000, activeScenarios: 2, maxConnections: 5, webhookRatePerMin: 30, dataTransferGb: 0.5, autoPauseThreshold: 3, alertChannel: 'email', updatedAt: '2026-12-01' },
  { id: 'q_starter', scopeType: 'plan', scopeName: 'Starter', monthlyOps: 10000, activeScenarios: 15, maxConnections: 20, webhookRatePerMin: 120, dataTransferGb: 5, autoPauseThreshold: 3, alertChannel: 'both', updatedAt: '2026-12-01' },
  { id: 'q_pro', scopeType: 'plan', scopeName: 'Pro', monthlyOps: 20000, activeScenarios: 50, maxConnections: 60, webhookRatePerMin: 300, dataTransferGb: 10, autoPauseThreshold: 5, alertChannel: 'both', updatedAt: '2026-12-10' },
  { id: 'q_team', scopeType: 'plan', scopeName: 'Team', monthlyOps: 50000, activeScenarios: 150, maxConnections: 200, webhookRatePerMin: 600, dataTransferGb: 25, autoPauseThreshold: 5, alertChannel: 'telegram', updatedAt: '2026-12-15' },
  { id: 'q_ent', scopeType: 'plan', scopeName: 'Enterprise', monthlyOps: 150000, activeScenarios: 999, maxConnections: 1000, webhookRatePerMin: 1500, dataTransferGb: 100, autoPauseThreshold: 10, alertChannel: 'both', updatedAt: '2026-12-20' },
];

export const SEED_ADMIN_CONNECTORS: AdminConnectorMeta[] = [
  { slug: 'webhook_trigger', name: 'Webhooks & Mailhooks', category: 'trigger', version: 'v2.4.0', status: 'Active', rateLimitPerMin: 600, errorRate24h: 0.4, runs24h: 6420, docsUrl: '/apps', commonErrorHint: 'Invalid HMAC signature or auth header mismatch.' },
  { slug: 'telegram_send_video', name: 'Telegram Bot Suite', category: 'telegram', version: 'v3.1.0', status: 'Active', rateLimitPerMin: 180, errorRate24h: 3.8, runs24h: 2140, docsUrl: '/apps', commonErrorHint: '400 Bad Request: invalid chat_id / thread_id=1 General topic.' },
  { slug: 'fb_page_video', name: 'Facebook Pages & Reels', category: 'social', version: 'v2.2.1', status: 'Active', rateLimitPerMin: 60, errorRate24h: 2.9, runs24h: 890, docsUrl: '/apps', commonErrorHint: 'Expired Graph API token or rate limit code 32.' },
  { slug: 'ig_reels_publish', name: 'Instagram Business', category: 'social', version: 'v1.9.0', status: 'Beta', rateLimitPerMin: 50, errorRate24h: 4.5, runs24h: 410, docsUrl: '/apps', commonErrorHint: 'Media container still processing or non-public MP4 URL.' },
  { slug: 'youtube_upload_short', name: 'YouTube Data API', category: 'video', version: 'v2.0.0', status: 'Active', rateLimitPerMin: 30, errorRate24h: 1.7, runs24h: 620, docsUrl: '/apps', commonErrorHint: 'Daily upload quota exceeded on project key.' },
  { slug: 'http_request', name: 'HTTP / REST Request', category: 'http', version: 'v3.0.2', status: 'Active', rateLimitPerMin: 300, errorRate24h: 2.1, runs24h: 4880, docsUrl: '/apps', commonErrorHint: 'Blocked SSRF target or upstream 502/timeout.' },
  { slug: 'ai_gemini_generate', name: 'Google Gemini AI', category: 'ai', version: 'v1.4.0', status: 'Beta', rateLimitPerMin: 120, errorRate24h: 0.9, runs24h: 1320, docsUrl: '/apps', commonErrorHint: 'Quota limit or missing API key in step config.' },
  { slug: 'google_sheets_append', name: 'Google Sheets', category: 'utility', version: 'v2.1.0', status: 'Active', rateLimitPerMin: 120, errorRate24h: 0.6, runs24h: 1580, docsUrl: '/apps', commonErrorHint: 'Spreadsheet permission denied for service account.' },
];

export const SEED_ADMIN_OAUTH: AdminOAuthProvider[] = [
  { id: 'oa_google', provider: 'Google (YouTube / Sheets / Drive)', clientId: '1014588869625-sf.apps.googleusercontent.com', clientSecretMasked: 'GOCSPX-••••••••8kQ2', redirectUri: 'https://sparkflow.app/api/oauth/google/callback', scopes: ['youtube.upload', 'spreadsheets', 'drive.readonly'], status: 'Connected', expiresAt: '2027-06-30', webhookSigningSecretMasked: 'whsec_••••••••a91f', lastTested: '2h ago' },
  { id: 'oa_meta', provider: 'Meta (Facebook Pages / Instagram)', clientId: '892412098744321', clientSecretMasked: '91fe••••••••c44a', redirectUri: 'https://sparkflow.app/api/oauth/meta/callback', scopes: ['pages_manage_posts', 'instagram_content_publish'], status: 'Expiring', expiresAt: '2027-01-14', webhookSigningSecretMasked: 'meta_••••••••22b0', lastTested: '14h ago' },
  { id: 'oa_slack', provider: 'Slack App Platform', clientId: '6231998.11200488', clientSecretMasked: 'slk_••••••••3x9z', redirectUri: 'https://sparkflow.app/api/oauth/slack/callback', scopes: ['chat:write', 'channels:read'], status: 'Connected', expiresAt: 'Never', webhookSigningSecretMasked: 'slksig_••••••••7d11', lastTested: '1d ago' },
  { id: 'oa_notion', provider: 'Notion Integrations', clientId: '', clientSecretMasked: 'Not configured', redirectUri: 'https://sparkflow.app/api/oauth/notion/callback', scopes: ['databases:read', 'pages:write'], status: 'Missing', expiresAt: '—', webhookSigningSecretMasked: '—', lastTested: 'Never' },
];

export const SEED_ADMIN_TEMPLATES: AdminTemplateCmsItem[] = [
  { id: 'atpl_1', title: 'Webhook → Download → Telegram Forum Topic', category: 'Marketing', difficulty: 'Beginner', apps: ['Webhooks', 'HTTP', 'Telegram'], featured: true, published: true, uses: 842, description: 'Catch incoming media JSON payloads and post directly into a Telegram Forum topic with retry handling.', blueprintJson: JSON.stringify({ steps: ['webhook_trigger', 'http_download', 'telegram_send_video'] }, null, 2), updatedAt: '2026-12-22' },
  { id: 'atpl_2', title: 'RSS Feed → Gemini AI Summary → Facebook Page', category: 'AI Workflows', difficulty: 'Intermediate', apps: ['RSS', 'Gemini', 'Facebook'], featured: true, published: true, uses: 615, description: 'Poll RSS headlines, generate clean social copy with Gemini, and schedule page posts.', blueprintJson: JSON.stringify({ steps: ['rss_poll', 'ai_gemini_generate', 'fb_page_post'] }, null, 2), updatedAt: '2026-12-25' },
  { id: 'atpl_3', title: 'Shopify Order → Router → Sheets & Alert', category: 'E-commerce', difficulty: 'Intermediate', apps: ['Webhooks', 'Router', 'Google Sheets', 'Telegram'], featured: false, published: true, uses: 320, description: 'Split high-value orders via external Router branches for instant team alerts.', blueprintJson: JSON.stringify({ steps: ['webhook_trigger', 'flow_router'] }, null, 2), updatedAt: '2026-12-18' },
  { id: 'atpl_4', title: 'Supabase Sync → Daily Digest Email', category: 'Databases', difficulty: 'Advanced', apps: ['Supabase', 'JSON', 'Gmail'], featured: false, published: false, uses: 0, description: 'Draft template awaiting final JSON field mapping validation.', blueprintJson: JSON.stringify({ steps: ['supabase_query', 'email_send'] }, null, 2), updatedAt: '2026-12-29' },
];

export const SEED_ADMIN_APP_REQUESTS: AdminAppRequest[] = [
  { id: 'req_1', appName: 'WhatsApp Business Cloud API', category: 'Messaging', requestedBy: 'ananya@example.com', votes: 84, status: 'Planned', replyNote: 'Scheduled for Q1 2027 connector sprint.', createdAt: '2026-12-08' },
  { id: 'req_2', appName: 'Razorpay Payment Webhooks', category: 'Finance', requestedBy: 'ops@example.com', votes: 61, status: 'In Progress', replyNote: 'HMAC signature preset under testing.', createdAt: '2026-12-14' },
  { id: 'req_3', appName: 'Zoho CRM Leads', category: 'CRM', requestedBy: 'sales@example.com', votes: 37, status: 'Under Review', replyNote: 'Collecting OAuth scope requirements.', createdAt: '2026-12-21' },
  { id: 'req_4', appName: 'Google Gemini Flash', category: 'AI Models', requestedBy: 'dev@example.com', votes: 112, status: 'Shipped', replyNote: 'Live in Sparkflow v6.0 module catalog.', createdAt: '2026-11-12' },
];

export const SEED_ADMIN_PLANS: AdminPlanTier[] = [
  { id: 'plan_free', name: 'Free', priceMonthlyInr: 0, priceAnnualInr: 0, priceMonthlyUsd: 0, priceAnnualUsd: 0, opsQuota: 1000, activeScenariosLimit: 2, subscribers: 184, features: { customWebhooks: true, teamSeats: false, subMinuteSchedule: false, priorityRetries: false, ssoSaml: false }, isActive: true },
  { id: 'plan_starter', name: 'Starter', priceMonthlyInr: 799, priceAnnualInr: 649, priceMonthlyUsd: 9, priceAnnualUsd: 7, opsQuota: 10000, activeScenariosLimit: 15, subscribers: 64, features: { customWebhooks: true, teamSeats: false, subMinuteSchedule: false, priorityRetries: true, ssoSaml: false }, isActive: true },
  { id: 'plan_pro', name: 'Pro', priceMonthlyInr: 1349, priceAnnualInr: 1079, priceMonthlyUsd: 16, priceAnnualUsd: 13, opsQuota: 20000, activeScenariosLimit: 50, subscribers: 42, features: { customWebhooks: true, teamSeats: true, subMinuteSchedule: true, priorityRetries: true, ssoSaml: false }, isActive: true },
  { id: 'plan_team', name: 'Team', priceMonthlyInr: 2499, priceAnnualInr: 1999, priceMonthlyUsd: 29, priceAnnualUsd: 24, opsQuota: 50000, activeScenariosLimit: 150, subscribers: 17, features: { customWebhooks: true, teamSeats: true, subMinuteSchedule: true, priorityRetries: true, ssoSaml: false }, isActive: true },
  { id: 'plan_enterprise', name: 'Enterprise', priceMonthlyInr: 4999, priceAnnualInr: 3999, priceMonthlyUsd: 59, priceAnnualUsd: 49, opsQuota: 150000, activeScenariosLimit: 999, subscribers: 5, features: { customWebhooks: true, teamSeats: true, subMinuteSchedule: true, priorityRetries: true, ssoSaml: true }, isActive: true },
];

export const SEED_ADMIN_TRANSACTIONS: AdminTransaction[] = [
  { id: 'TXN-90241', userEmail: 'ananya@example.com', userName: 'Ananya Verma', planOrAddon: 'Enterprise Plan (Monthly)', amountInr: 4999, amountUsd: 59, taxPct: 18, method: 'UPI', status: 'Paid', createdAt: '2026-12-28 10:15 IST' },
  { id: 'TXN-90240', userEmail: 'media@example.com', userName: 'Media Desk', planOrAddon: 'Team Plan (Monthly)', amountInr: 2499, amountUsd: 29, taxPct: 18, method: 'Card', status: 'Paid', createdAt: '2026-12-26 18:42 IST' },
  { id: 'TXN-90239', userEmail: 'sandbox@example.com', userName: 'Trial Runner', planOrAddon: '+10k Ops Add-on', amountInr: 399, amountUsd: 5, taxPct: 18, method: 'UPI', status: 'Failed', createdAt: '2026-12-24 09:11 IST' },
  { id: 'TXN-90238', userEmail: 'owner@sparkflow.app', userName: 'Pushpendra Singh', planOrAddon: 'Pro Plan (Annual)', amountInr: 12948, amountUsd: 156, taxPct: 18, method: 'NEFT/IMPS', status: 'Paid', createdAt: '2026-12-12 14:20 IST' },
];

export const SEED_ADMIN_COUPONS: AdminCoupon[] = [
  { id: 'cpn_1', code: 'LAUNCH2027', discountType: 'percent', discountValue: 25, allowedPlans: ['Starter', 'Pro', 'Team'], usedCount: 19, usageLimit: 100, expiresAt: '2027-02-28', isActive: true },
  { id: 'cpn_2', code: 'INDIA500', discountType: 'flat', discountValue: 500, allowedPlans: ['Pro', 'Enterprise'], usedCount: 8, usageLimit: 50, expiresAt: '2027-03-31', isActive: true },
  { id: 'cpn_3', code: 'BETAFREE', discountType: 'percent', discountValue: 100, allowedPlans: ['Starter'], usedCount: 25, usageLimit: 25, expiresAt: '2026-11-30', isActive: false },
];

export const SEED_ADMIN_BROADCASTS: AdminBroadcastBanner[] = [
  { id: 'brd_1', title: 'Instagram Reels Connector Beta', message: 'IG Business publishing v1.9 is open for Pro & Team workspaces.', severity: 'info', audience: 'Paid', startAt: '2026-12-25', endAt: '2027-01-15', isActive: true },
];

export const SEED_ADMIN_NOTIF_TEMPLATES: AdminNotificationTemplate[] = [
  { id: 'nt_1', key: 'scenario_auto_paused', name: 'Scenario Auto-Paused Alert', channel: 'Both', subject: '[Sparkflow] Auto-paused: {{scenario_name}}', body: 'Your scenario "{{scenario_name}}" hit {{error_count}} consecutive failures in {{failed_module}}. Last error: {{error_message}}', updatedAt: '2026-12-20' },
  { id: 'nt_2', key: 'quota_80', name: 'Operations Quota 80% Warning', channel: 'Email', subject: '[Sparkflow] 80% of monthly operations used', body: 'Workspace {{workspace_name}} has used 80% of its monthly quota. Top up operations to avoid interruptions.', updatedAt: '2026-12-18' },
  { id: 'nt_3', key: 'welcome_user', name: 'Welcome Email', channel: 'Email', subject: 'Welcome to Sparkflow Automation', body: 'Hi {{name}}, start by building your first Webhook → Telegram scenario in under 2 minutes.', updatedAt: '2026-12-01' },
];

export const SEED_ADMIN_TICKETS: AdminSupportTicket[] = [
  {
    id: 'TKT-412',
    subject: 'Telegram topic message returns Bad Request',
    userName: 'Ananya Verma',
    userEmail: 'ananya@example.com',
    plan: 'Enterprise',
    workspaceName: 'Agency Social Hub',
    status: 'Open',
    priority: 'High',
    activeLimits: '150,000 ops/mo · 999 scenarios',
    recentFailedRuns: [
      { id: 'log_8821', scenario: 'Daily Reels -> TG Topic', error: '400 Bad Request: message thread not found (thread_id=1)', time: '24m ago' },
      { id: 'log_8812', scenario: 'Daily Reels -> TG Topic', error: '400 Bad Request: chat not found', time: '2h ago' },
    ],
    messages: [
      { sender: 'user', author: 'Ananya Verma', text: 'General topic link paste kiya tha aur message_thread_id=1 fail ho raha hai.', time: '12:12 PM IST' },
    ],
    updatedAt: '12:12 PM IST',
  },
  {
    id: 'TKT-409',
    subject: 'Upgrade invoice GST breakdown needed',
    userName: 'Media Desk',
    userEmail: 'media@example.com',
    plan: 'Team',
    workspaceName: 'Stateside Chronicle Automation',
    status: 'In Progress',
    priority: 'Normal',
    activeLimits: '50,000 ops/mo · 150 scenarios',
    recentFailedRuns: [],
    messages: [
      { sender: 'user', author: 'Media Desk', text: 'Please share TXN-90240 invoice copy with 18% GST breakup.', time: 'Yesterday' },
      { sender: 'staff', author: 'Billing Manager', text: 'Invoice PDF is regenerated and shared in your Billing tab.', time: '09:30 AM IST' },
    ],
    updatedAt: '09:30 AM IST',
  },
];

export const SEED_ADMIN_CMS: AdminCmsConfig = {
  heroTitle: 'Automate every app, webhook & AI workflow without limits',
  heroSubtitle: 'Visual scenarios, elastic routers, instant webhooks, and encrypted credentials on Cloudflare Workers.',
  docsUrl: 'https://sparkflow.app/docs',
  changelogUrl: 'https://sparkflow.app/changelog',
  termsUrl: 'https://sparkflow.app/terms',
  privacyUrl: 'https://sparkflow.app/privacy',
  metaTitle: 'Sparkflow — Codeless Workflow Automation Platform',
  metaDescription: 'Build Make.com-style automations with webhooks, routers, Telegram, YouTube, Meta, and AI models.',
  ogImageUrl: '',
  sitemapEnabled: true,
  allowIndexing: true,
};

export const SEED_ADMIN_STAFF: AdminStaffMember[] = [
  { id: 'st_1', name: 'Pushpendra Singh', email: 'owner@sparkflow.app', role: 'super_admin', status: 'Active', lastLogin: 'Just now' },
  { id: 'st_2', name: 'Riya Sharma', email: 'support@sparkflow.app', role: 'support', status: 'Active', lastLogin: '1h ago' },
  { id: 'st_3', name: 'Vikram Nair', email: 'billing@sparkflow.app', role: 'billing', status: 'Active', lastLogin: '3h ago' },
  { id: 'st_4', name: 'Meera Joshi', email: 'content@sparkflow.app', role: 'content', status: 'Invited', lastLogin: 'Never' },
];

export const SEED_ADMIN_SECURITY: AdminSecurityConfig = {
  ssrfBlockPrivateIps: true,
  ssrfBlockedCidrs: ['127.0.0.0/8', '10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '169.254.169.254/32', '::1/128'],
  ipBlocklist: ['198.51.100.44'],
  emailDomainBlocklist: ['tempmail.com', 'throwaway.email'],
  webhookThrottlePerMin: 120,
  runawayLoopMaxSteps: 40,
  maxConsecutiveFailuresGlobal: 3,
};

export const SEED_ADMIN_FLAGS: AdminFeatureFlag[] = [
  { id: 'ff_1', key: 'elastic_router_canvas_v2', description: 'Draggable free-form canvas with external elastic Router branch wires', environment: 'production', rolloutPct: 100, allowlist: ['owner@sparkflow.app'], updatedAt: '2026-12-30' },
  { id: 'ff_2', key: 'ai_blueprint_generator', description: 'Prompt-to-scenario JSON blueprint draft helper inside Templates', environment: 'staging', rolloutPct: 20, allowlist: ['owner@sparkflow.app', 'ananya@example.com'], updatedAt: '2026-12-28' },
  { id: 'ff_3', key: 'sub_minute_cron_scheduler', description: '30-second scheduled triggers for Enterprise tier', environment: 'production', rolloutPct: 10, allowlist: ['ananya@example.com'], updatedAt: '2026-12-26' },
  { id: 'ff_4', key: 'devices_local_agent_ui', description: 'Expose Devices & Local Agents sidebar section to workspaces', environment: 'production', rolloutPct: 100, allowlist: [], updatedAt: '2026-12-29' },
];

export const SEED_ADMIN_AUDIT: AdminAuditEntry[] = [
  { id: 'aud_1', timestamp: '2026-12-30 11:42 IST', adminUser: 'owner@sparkflow.app', adminRole: 'super_admin', actionType: 'module.status_changed', targetResource: 'ig_reels_publish', before: { status: 'Active' }, after: { status: 'Beta' }, ipAddress: '103.82.xx.xx' },
  { id: 'aud_2', timestamp: '2026-12-29 18:10 IST', adminUser: 'billing@sparkflow.app', adminRole: 'billing', actionType: 'coupon.created', targetResource: 'LAUNCH2027', before: null, after: { discountPct: 25, usageLimit: 100 }, ipAddress: '103.82.xx.xx' },
  { id: 'aud_3', timestamp: '2026-12-28 14:05 IST', adminUser: 'owner@sparkflow.app', adminRole: 'super_admin', actionType: 'quota.updated', targetResource: 'plan:Pro', before: { autoPauseThreshold: 3 }, after: { autoPauseThreshold: 5 }, ipAddress: '103.82.xx.xx' },
];
