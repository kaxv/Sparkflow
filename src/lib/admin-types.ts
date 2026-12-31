export type InternalAdminRole = 'super_admin' | 'support' | 'billing' | 'content';

export type AdminPermission =
  | 'overview.view'
  | 'health.view'
  | 'health.control'
  | 'logs.view'
  | 'logs.delete'
  | 'users.view'
  | 'users.edit'
  | 'users.ban'
  | 'users.impersonate'
  | 'workspaces.manage'
  | 'quotas.manage'
  | 'modules.manage'
  | 'oauth.manage'
  | 'templates.manage'
  | 'requests.manage'
  | 'plans.manage'
  | 'transactions.view'
  | 'transactions.refund'
  | 'coupons.manage'
  | 'broadcasts.manage'
  | 'tickets.manage'
  | 'cms.manage'
  | 'settings.manage'
  | 'rbac.manage'
  | 'security.manage'
  | 'flags.manage'
  | 'audit.view';

export type ConnectorHealthStatus = 'Active' | 'Beta' | 'Maintenance' | 'Disabled';

export interface AdminUserMeta {
  uid: string;
  plan: 'Free' | 'Starter' | 'Pro' | 'Team' | 'Enterprise';
  status: 'active' | 'suspended' | 'banned' | 'pending';
  emailVerified: boolean;
  opsUsed: number;
  opsLimit: number;
  connectionsCount: number;
  activeScenarios: number;
  totalScenarios: number;
  workspaces: string[];
  recentFailures: { id: string; scenario: string; error: string; time: string }[];
  notes: string;
  lastActive: string;
}

export interface AdminWorkspaceRecord {
  id: string;
  name: string;
  ownerName: string;
  ownerEmail: string;
  plan: 'Free' | 'Starter' | 'Pro' | 'Team' | 'Enterprise';
  membersCount: number;
  activeScenarios: number;
  storageUsedMb: number;
  storageLimitMb: number;
  opsUsed: number;
  opsLimit: number;
  status: 'Active' | 'Paused' | 'Suspended';
  createdAt: string;
}

export interface AdminQuotaRule {
  id: string;
  scopeType: 'plan' | 'user' | 'workspace';
  scopeName: string;
  monthlyOps: number;
  activeScenarios: number;
  maxConnections: number;
  webhookRatePerMin: number;
  dataTransferGb: number;
  autoPauseThreshold: number;
  alertChannel: 'telegram' | 'email' | 'both' | 'none';
  updatedAt: string;
}

export interface AdminConnectorMeta {
  slug: string;
  name: string;
  category: string;
  version: string;
  status: ConnectorHealthStatus;
  rateLimitPerMin: number;
  errorRate24h: number;
  runs24h: number;
  docsUrl: string;
  commonErrorHint: string;
}

export interface AdminOAuthProvider {
  id: string;
  provider: string;
  clientId: string;
  clientSecretMasked: string;
  redirectUri: string;
  scopes: string[];
  status: 'Connected' | 'Expiring' | 'Missing';
  expiresAt: string;
  webhookSigningSecretMasked: string;
  lastTested: string;
}

export interface AdminTemplateCmsItem {
  id: string;
  title: string;
  category: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  apps: string[];
  featured: boolean;
  published: boolean;
  uses: number;
  description: string;
  blueprintJson: string;
  updatedAt: string;
}

export interface AdminAppRequest {
  id: string;
  appName: string;
  category: string;
  requestedBy: string;
  votes: number;
  status: 'Under Review' | 'Planned' | 'In Progress' | 'Shipped' | 'Declined';
  replyNote: string;
  createdAt: string;
}

export interface AdminPlanTier {
  id: string;
  name: string;
  priceMonthlyInr: number;
  priceAnnualInr: number;
  priceMonthlyUsd: number;
  priceAnnualUsd: number;
  opsQuota: number;
  activeScenariosLimit: number;
  subscribers: number;
  features: {
    customWebhooks: boolean;
    teamSeats: boolean;
    subMinuteSchedule: boolean;
    priorityRetries: boolean;
    ssoSaml: boolean;
  };
  isActive: boolean;
}

export interface AdminTransaction {
  id: string;
  userEmail: string;
  userName: string;
  planOrAddon: string;
  amountInr: number;
  amountUsd: number;
  taxPct: number;
  method: 'UPI' | 'Card' | 'NEFT/IMPS' | 'PayPal' | 'Bonus Credit';
  status: 'Paid' | 'Failed' | 'Refunded' | 'Pending';
  createdAt: string;
}

export interface AdminCoupon {
  id: string;
  code: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  allowedPlans: string[];
  usedCount: number;
  usageLimit: number;
  expiresAt: string;
  isActive: boolean;
}

export interface AdminBroadcastBanner {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'maintenance';
  audience: 'All' | 'Free' | 'Paid';
  startAt: string;
  endAt: string;
  isActive: boolean;
}

export interface AdminNotificationTemplate {
  id: string;
  key: string;
  name: string;
  channel: 'Email' | 'Telegram' | 'Both';
  subject: string;
  body: string;
  updatedAt: string;
}

export interface AdminSupportTicket {
  id: string;
  subject: string;
  userName: string;
  userEmail: string;
  plan: string;
  workspaceName: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  priority: 'Low' | 'Normal' | 'High' | 'Urgent';
  activeLimits: string;
  recentFailedRuns: { id: string; scenario: string; error: string; time: string }[];
  messages: { sender: 'user' | 'staff'; author: string; text: string; time: string }[];
  updatedAt: string;
}

export interface AdminCmsConfig {
  heroTitle: string;
  heroSubtitle: string;
  docsUrl: string;
  changelogUrl: string;
  termsUrl: string;
  privacyUrl: string;
  metaTitle: string;
  metaDescription: string;
  ogImageUrl: string;
  sitemapEnabled: boolean;
  allowIndexing: boolean;
}

export interface AdminStaffMember {
  id: string;
  name: string;
  email: string;
  role: InternalAdminRole;
  status: 'Active' | 'Invited' | 'Suspended';
  lastLogin: string;
}

export interface AdminSecurityConfig {
  ssrfBlockPrivateIps: boolean;
  ssrfBlockedCidrs: string[];
  ipBlocklist: string[];
  emailDomainBlocklist: string[];
  webhookThrottlePerMin: number;
  runawayLoopMaxSteps: number;
  maxConsecutiveFailuresGlobal: number;
}

export interface AdminFeatureFlag {
  id: string;
  key: string;
  description: string;
  environment: 'production' | 'staging' | 'off';
  rolloutPct: number;
  allowlist: string[];
  updatedAt: string;
}

export interface AdminAuditEntry {
  id: string;
  timestamp: string;
  adminUser: string;
  adminRole: InternalAdminRole;
  actionType: string;
  targetResource: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  ipAddress: string;
}

export interface AdminToast {
  id: string;
  kind: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
}

export interface AdminHealthResponse {
  ok: boolean;
  checkedAt: string;
  firestore: { ok: boolean; latencyMs: number; error?: string };
  secrets: { key: string; label: string; required: boolean; loaded: boolean; note: string }[];
  metrics: {
    users: number;
    workflows: number;
    activeWorkflows: number;
    pausedWorkflows: number;
    autoPausedWorkflows: number;
    modules: number;
    logs: number;
    runs24h: number;
    failed24h: number;
    errorRate24h: number;
    subrequestWarnings: number;
  };
  connectorDiagnostics: {
    connector: string;
    failures: number;
    sampleError: string;
    hint: string;
  }[];
  runtime: {
    workerRuntime: string;
    webhookListenerStatus: string;
    cronSchedulerLagSec: number;
    queueDepth: number;
  };
  collections?: AdminCollectionStatus[];
}

export interface AdminCollectionStatus {
  name: string;
  section: string;
  mode: 'core' | 'admin' | 'config';
  exists: boolean;
  autoCreated: boolean;
  realDocCount: number;
  lastCheckedAt: string;
}
