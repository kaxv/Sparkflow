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

export const ALL_ADMIN_PERMISSIONS: AdminPermission[] = [
  'overview.view',
  'health.view',
  'health.control',
  'logs.view',
  'logs.delete',
  'users.view',
  'users.edit',
  'users.ban',
  'users.impersonate',
  'workspaces.manage',
  'quotas.manage',
  'modules.manage',
  'oauth.manage',
  'templates.manage',
  'requests.manage',
  'plans.manage',
  'transactions.view',
  'transactions.refund',
  'coupons.manage',
  'broadcasts.manage',
  'tickets.manage',
  'cms.manage',
  'settings.manage',
  'rbac.manage',
  'security.manage',
  'flags.manage',
  'audit.view',
];

export const ROLE_LABELS: Record<InternalAdminRole, string> = {
  super_admin: 'Super Admin',
  support: 'Support Agent',
  billing: 'Billing Manager',
  content: 'Content & Apps Manager',
};

export const ROLE_PERMISSIONS: Record<InternalAdminRole, AdminPermission[]> = {
  super_admin: ALL_ADMIN_PERMISSIONS,
  support: [
    'overview.view',
    'health.view',
    'logs.view',
    'users.view',
    'users.impersonate',
    'tickets.manage',
    'requests.manage',
    'audit.view',
  ],
  billing: [
    'overview.view',
    'users.view',
    'plans.manage',
    'transactions.view',
    'transactions.refund',
    'coupons.manage',
    'audit.view',
  ],
  content: [
    'overview.view',
    'modules.manage',
    'templates.manage',
    'requests.manage',
    'broadcasts.manage',
    'cms.manage',
    'flags.manage',
  ],
};

// Operational default config objects only (zero dummy records).
export const SEED_ADMIN_CMS: AdminCmsConfig = {
  heroTitle: 'Sparkflow',
  heroSubtitle: 'Visual workflow automation platform',
  docsUrl: '',
  changelogUrl: '',
  termsUrl: '',
  privacyUrl: '',
  metaTitle: 'Sparkflow — Workflow Automation',
  metaDescription: 'Automate APIs, webhooks, and apps visually.',
  ogImageUrl: '',
  sitemapEnabled: true,
  allowIndexing: true,
};

export const SEED_ADMIN_SECURITY: AdminSecurityConfig = {
  ssrfBlockPrivateIps: true,
  ssrfBlockedCidrs: [
    '10.0.0.0/8',
    '172.16.0.0/12',
    '192.168.0.0/16',
    '127.0.0.0/8',
    '169.254.0.0/16',
  ],
  ipBlocklist: [],
  emailDomainBlocklist: [],
  webhookThrottlePerMin: 120,
  runawayLoopMaxSteps: 50,
  maxConsecutiveFailuresGlobal: 10,
};

// Kept empty intentionally so no dummy data is injected into UI or Firestore.
export const SEED_WORKSPACES: AdminWorkspaceRecord[] = [];
export const SEED_QUOTAS: AdminQuotaRule[] = [];
export const SEED_CONNECTORS: AdminConnectorMeta[] = [];
export const SEED_OAUTH_PROVIDERS: AdminOAuthProvider[] = [];
export const SEED_TEMPLATES: AdminTemplateCmsItem[] = [];
export const SEED_APP_REQUESTS: AdminAppRequest[] = [];
export const SEED_PLANS: AdminPlanTier[] = [];
export const SEED_TRANSACTIONS: AdminTransaction[] = [];
export const SEED_COUPONS: AdminCoupon[] = [];
export const SEED_BROADCASTS: AdminBroadcastBanner[] = [];
export const SEED_NOTIF_TEMPLATES: AdminNotificationTemplate[] = [];
export const SEED_TICKETS: AdminSupportTicket[] = [];
export const SEED_STAFF: AdminStaffMember[] = [];
export const SEED_FEATURE_FLAGS: AdminFeatureFlag[] = [];
export const SEED_AUDIT_ENTRIES: AdminAuditEntry[] = [];
