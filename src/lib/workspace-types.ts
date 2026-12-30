export type WorkspaceRole = 'owner' | 'admin' | 'member' | 'viewer';

export interface WorkspaceItem {
  id: string;
  name: string;
  plan: 'Free' | 'Core' | 'Pro' | 'Enterprise';
  type: 'Personal' | 'Team';
  membersCount: number;
  operationsUsed: number;
  operationsLimit: number;
  dataTransferMb: number;
  dataTransferLimitMb: number;
  resetDate: string;
}

export interface ScenarioFolder {
  id: string;
  name: string;
  color: string;
}

export interface WorkspaceNotification {
  id: string;
  title: string;
  message: string;
  severity: 'error' | 'warning' | 'info' | 'success';
  href: string;
  timestamp: string;
  read: boolean;
}

export interface ToastItem {
  id: string;
  kind: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
}

export interface ConnectionRecord {
  id: string;
  name: string;
  appKey: string;
  appName: string;
  appColor: string;
  appIcon: string;
  authMethod: 'OAuth2' | 'API Key' | 'Basic';
  status: 'Verified' | 'Expiring Soon' | 'Expired' | 'Error';
  linkedScenarioIds: string[];
  linkedScenarioNames: string[];
  createdBy: string;
  sharedWithTeam: boolean;
  updatedAt: string;
}

export interface TemplateItem {
  id: string;
  title: string;
  description: string;
  category: 'CRM' | 'Marketing' | 'E-commerce' | 'Slack/Notifications' | 'Databases' | 'AI Workflows' | 'Finance';
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  popularity: number;
  apps: { key: string; name: string; icon: string; color: string; slug: string }[];
  defaultPurpose: string;
  schedule: string;
}

export interface CustomAppItem {
  id: string;
  name: string;
  baseUrl: string;
  authType: 'OAuth2' | 'API Key' | 'Bearer Token' | 'Basic';
  status: 'Published' | 'Draft' | 'Private';
  modulesCount: number;
  description: string;
  jsonSpec: string;
  updatedAt: string;
}

export interface DataStructureField {
  key: string;
  type: 'text' | 'number' | 'boolean' | 'date' | 'url' | 'array' | 'object';
  required: boolean;
  description?: string;
}

export interface DataStructureRecord {
  id: string;
  name: string;
  format: 'JSON' | 'XML' | 'CSV';
  fields: DataStructureField[];
  linkedScenarios: number;
  linkedStores: number;
  updatedAt: string;
}

export interface DataStoreRecord {
  id: string;
  name: string;
  structureId: string;
  structureName: string;
  storageUsedMb: number;
  storageQuotaMb: number;
  rows: Record<string, string | number | boolean>[];
  columns: string[];
  updatedAt: string;
}

export interface DeviceAgentRecord {
  id: string;
  name: string;
  platform: 'Android' | 'Windows' | 'Linux' | 'macOS';
  status: 'Online' | 'Offline';
  lastHeartbeat: string;
  pairingToken: string;
  assignedScenarios: string[];
}

export interface IncompleteExecutionRecord {
  id: string;
  timestamp: string;
  scenarioId: string;
  scenarioName: string;
  failedModule: string;
  errorMessage: string;
  retryCount: number;
  status: 'Pending' | 'Resolving';
  payload: Record<string, unknown>;
}

export interface AuditLogRecord {
  id: string;
  timestamp: string;
  user: string;
  action: 'scenario.edited' | 'scenario.toggled' | 'scenario.deleted' | 'connection.created' | 'member.role_changed' | 'webhook.saved' | 'billing.updated';
  target: string;
  details: string;
}

export interface TeamMemberRecord {
  id: string;
  name: string;
  email: string;
  role: WorkspaceRole;
  lastActive: string;
  status: 'Active' | 'Invited';
  avatarColor: string;
}

export interface InvoiceRecord {
  id: string;
  date: string;
  amountUsd: number;
  amountInr: number;
  taxPct: number;
  status: 'Paid' | 'Pending' | 'Failed';
  plan: string;
}

export interface ApiTokenRecord {
  id: string;
  label: string;
  prefix: string;
  scopes: string[];
  expiry: string;
  lastUsed: string;
  status: 'Active' | 'Revoked';
}

export interface WorkspaceVaultKey {
  id: string;
  name: string;
  type: 'API Key' | 'Client Secret' | 'SSH/SSL Cert' | 'Env Variable';
  maskedValue: string;
  rawPreview?: string;
  usageCount: number;
  expiryDate: string;
  updatedAt: string;
}

export interface OrgSettingsState {
  orgName: string;
  timezone: string;
  dateFormat: string;
  dataResidency: string;
  retentionDays: number;
  ssoEnabled: boolean;
  enforce2fa: boolean;
  currency: 'INR' | 'USD';
  devicesModuleEnabled: boolean;
  webhookNotifyUrl: string;
}
