import type {
  ApiTokenRecord, AuditLogRecord, ConnectionRecord, CustomAppItem, DataStoreRecord,
  DataStructureRecord, DeviceAgentRecord, IncompleteExecutionRecord, InvoiceRecord,
  OrgSettingsState, ScenarioFolder, TeamMemberRecord, TemplateItem, WorkspaceItem,
  WorkspaceNotification, WorkspaceVaultKey,
} from './workspace-types';

export const SEED_WORKSPACES: WorkspaceItem[] = [
  {
    id: 'ws_personal', name: 'Personal Workspace', plan: 'Pro', type: 'Personal',
    membersCount: 1, operationsUsed: 16840, operationsLimit: 20000,
    dataTransferMb: 1420, dataTransferLimitMb: 5120, resetDate: 'Jan 01, 2027',
  },
  {
    id: 'ws_team', name: 'Growth Automation Team', plan: 'Enterprise', type: 'Team',
    membersCount: 6, operationsUsed: 84200, operationsLimit: 150000,
    dataTransferMb: 6810, dataTransferLimitMb: 25600, resetDate: 'Jan 01, 2027',
  },
];

export const SEED_FOLDERS: ScenarioFolder[] = [
  { id: 'fld_social', name: 'Social Media', color: '#6366f1' },
  { id: 'fld_ecom', name: 'E-commerce & Orders', color: '#10b981' },
  { id: 'fld_ai', name: 'AI & Content Ops', color: '#a855f7' },
  { id: 'fld_alerts', name: 'Monitoring & Alerts', color: '#f59e0b' },
];

export const SEED_NOTIFICATIONS: WorkspaceNotification[] = [
  {
    id: 'nt_1', title: 'Quota Warning (84% Used)',
    message: 'Personal Workspace has used 16,840 of 20,000 monthly operations.',
    severity: 'warning', href: '/billing', timestamp: '12 mins ago', read: false,
  },
  {
    id: 'nt_2', title: 'OAuth Connection Expiring Soon',
    message: 'YouTube Creator OAuth token expires in 3 days. Re-authorise to avoid pauses.',
    severity: 'warning', href: '/connections', timestamp: '1 hour ago', read: false,
  },
  {
    id: 'nt_3', title: 'Incomplete Execution Pending',
    message: 'Order Sync -> Slack failed at HTTP Request (502 Bad Gateway).',
    severity: 'error', href: '/incomplete-executions', timestamp: '2 hours ago', read: false,
  },
  {
    id: 'nt_4', title: 'Webhook Data Saved',
    message: 'Saved sample payload pinned for Shopify Orders Trigger.',
    severity: 'success', href: '/webhooks', timestamp: 'Yesterday', read: true,
  },
];

export const SEED_CONNECTIONS: ConnectionRecord[] = [
  {
    id: 'conn_tg_1', name: 'Main Telegram Bot', appKey: 'telegram', appName: 'Telegram',
    appColor: '#0088cc', appIcon: 'Send', authMethod: 'API Key', status: 'Verified',
    linkedScenarioIds: [], linkedScenarioNames: ['RSS to Telegram + FB', 'Failure Alert Router'],
    createdBy: 'Owner', sharedWithTeam: true, updatedAt: '2026-12-28',
  },
  {
    id: 'conn_fb_1', name: 'Brand Facebook Page', appKey: 'facebook', appName: 'Facebook',
    appColor: '#1877f2', appIcon: 'Facebook', authMethod: 'OAuth2', status: 'Verified',
    linkedScenarioIds: [], linkedScenarioNames: ['Video Auto-Post Multi-Platform'],
    createdBy: 'Owner', sharedWithTeam: true, updatedAt: '2026-12-27',
  },
  {
    id: 'conn_yt_1', name: 'YouTube Shorts Channel', appKey: 'youtube', appName: 'YouTube',
    appColor: '#ff0000', appIcon: 'Youtube', authMethod: 'OAuth2', status: 'Expiring Soon',
    linkedScenarioIds: [], linkedScenarioNames: ['YouTube Shorts Uploader'],
    createdBy: 'Owner', sharedWithTeam: false, updatedAt: '2026-12-20',
  },
  {
    id: 'conn_sl_1', name: 'Ops Slack Channel', appKey: 'slack', appName: 'Slack',
    appColor: '#4a154b', appIcon: 'Hash', authMethod: 'API Key', status: 'Expired',
    linkedScenarioIds: [], linkedScenarioNames: ['Shopify Order Notifier'],
    createdBy: 'Team Admin', sharedWithTeam: true, updatedAt: '2026-12-05',
  },
  {
    id: 'conn_gm_1', name: 'Personal Gmail Alerts', appKey: 'gmail', appName: 'Gmail / Email',
    appColor: '#ea4335', appIcon: 'Mail', authMethod: 'Basic', status: 'Verified',
    linkedScenarioIds: [], linkedScenarioNames: ['Daily Summary Report'],
    createdBy: 'Owner', sharedWithTeam: false, updatedAt: '2026-12-29',
  },
];

export const SEED_TEMPLATES: TemplateItem[] = [
  {
    id: 'tpl_1', title: 'Webhook -> AI Summary -> Telegram & Gmail',
    description: 'Detect incoming JSON webhooks, summarize content with Gemini AI, and branch outputs simultaneously to Telegram and Gmail.',
    category: 'AI Workflows', difficulty: 'Beginner', popularity: 98,
    defaultPurpose: 'Summarize incoming webhook payloads using AI and deliver updates across Telegram and email.',
    schedule: 'instant',
    apps: [
      { key: 'webhooks', name: 'Webhooks', icon: 'Webhook', color: '#8b5cf6', slug: 'webhook_trigger' },
      { key: 'gemini', name: 'Google Gemini', icon: 'Sparkles', color: '#4285f4', slug: 'ai_gemini_generate' },
      { key: 'flow', name: 'Router', icon: 'GitBranch', color: '#f59e0b', slug: 'flow_router' },
      { key: 'telegram', name: 'Telegram', icon: 'Send', color: '#0088cc', slug: 'telegram_send_message' },
    ],
  },
  {
    id: 'tpl_2', title: 'Shopify Order -> Google Sheets -> Slack Alert',
    description: 'Capture new storefront orders, append clean rows to Google Sheets, and send an instant Slack notification.',
    category: 'E-commerce', difficulty: 'Beginner', popularity: 94,
    defaultPurpose: 'Log every new e-commerce order into Google Sheets and notify the fulfilment channel on Slack.',
    schedule: 'instant',
    apps: [
      { key: 'webhooks', name: 'Webhooks', icon: 'Webhook', color: '#8b5cf6', slug: 'webhook_trigger' },
      { key: 'google_sheets', name: 'Google Sheets', icon: 'Table', color: '#16a34a', slug: 'google_sheets_append' },
      { key: 'slack', name: 'Slack', icon: 'Hash', color: '#4a154b', slug: 'slack_webhook' },
    ],
  },
  {
    id: 'tpl_3', title: 'RSS Feed -> Deduplicate -> Multi-Social Post',
    description: 'Poll an RSS feed automatically, skip already-posted links via Firestore Dedup, shorten URL, and distribute to X + Facebook.',
    category: 'Marketing', difficulty: 'Intermediate', popularity: 91,
    defaultPurpose: 'Automate RSS publishing without duplicates across social media channels.',
    schedule: '1h',
    apps: [
      { key: 'rss', name: 'RSS / Feeds', icon: 'Rss', color: '#f97316', slug: 'rss_parse_feed' },
      { key: 'flow', name: 'Deduplicate', icon: 'CopyCheck', color: '#d97706', slug: 'flow_dedup_check' },
      { key: 'utilities', name: 'TinyURL', icon: 'Link2', color: '#0369a1', slug: 'url_shorten_tiny' },
      { key: 'x', name: 'X (Twitter)', icon: 'Twitter', color: '#111827', slug: 'x_create_post' },
    ],
  },
  {
    id: 'tpl_4', title: 'Lead Form Webhook -> Notion CRM -> WhatsApp',
    description: 'Route inbound CRM leads to Notion database and trigger instant WhatsApp follow-up messages.',
    category: 'CRM', difficulty: 'Intermediate', popularity: 87,
    defaultPurpose: 'Sync inbound lead forms to Notion CRM and message prospects instantly on WhatsApp.',
    schedule: 'instant',
    apps: [
      { key: 'webhooks', name: 'Webhooks', icon: 'Webhook', color: '#8b5cf6', slug: 'webhook_trigger' },
      { key: 'notion', name: 'Notion', icon: 'BookOpen', color: '#334155', slug: 'notion_create_page' },
      { key: 'whatsapp', name: 'WhatsApp', icon: 'PhoneCall', color: '#25d366', slug: 'whatsapp_send_message' },
    ],
  },
  {
    id: 'tpl_5', title: 'Webhook -> Math Tax Calc -> Supabase DB',
    description: 'Compute GST/tax amounts safely from invoice events and store normalized records inside Supabase.',
    category: 'Finance', difficulty: 'Intermediate', popularity: 82,
    defaultPurpose: 'Calculate invoice tax totals and archive ledger rows in Supabase.',
    schedule: 'instant',
    apps: [
      { key: 'webhooks', name: 'Webhooks', icon: 'Webhook', color: '#8b5cf6', slug: 'webhook_trigger' },
      { key: 'math', name: 'Math & Logic', icon: 'Calculator', color: '#475569', slug: 'math_evaluate' },
      { key: 'supabase', name: 'Supabase', icon: 'Database', color: '#3ecf8e', slug: 'supabase_insert_row' },
    ],
  },
  {
    id: 'tpl_6', title: 'Video Download -> FB Page + YouTube Shorts',
    description: 'Stream video URLs, auto-detect MIME/extension, and publish to Facebook Page and YouTube Shorts in parallel.',
    category: 'Slack/Notifications', difficulty: 'Advanced', popularity: 96,
    defaultPurpose: 'Automate short-form video cross-posting across Facebook and YouTube.',
    schedule: 'instant',
    apps: [
      { key: 'webhooks', name: 'Webhooks', icon: 'Webhook', color: '#8b5cf6', slug: 'webhook_trigger' },
      { key: 'http', name: 'HTTP / Files', icon: 'Download', color: '#0ea5e9', slug: 'http_downloader' },
      { key: 'flow', name: 'Router', icon: 'GitBranch', color: '#f59e0b', slug: 'flow_router' },
      { key: 'youtube', name: 'YouTube', icon: 'Youtube', color: '#ff0000', slug: 'youtube_upload_shorts' },
    ],
  },
  {
    id: 'tpl_7', title: 'JSON Webhook -> Airtable Sync -> Discord',
    description: 'Extract nested paths from incoming JSON events, insert clean rows in Airtable, and post summaries to Discord.',
    category: 'Databases', difficulty: 'Beginner', popularity: 79,
    defaultPurpose: 'Normalize nested webhook JSON into Airtable and broadcast updates on Discord.',
    schedule: 'instant',
    apps: [
      { key: 'webhooks', name: 'Webhooks', icon: 'Webhook', color: '#8b5cf6', slug: 'webhook_trigger' },
      { key: 'json', name: 'JSON Tools', icon: 'FileJson', color: '#0f766e', slug: 'json_parse_extract' },
      { key: 'airtable', name: 'Airtable', icon: 'FileSpreadsheet', color: '#18bfff', slug: 'airtable_create_record' },
      { key: 'discord', name: 'Discord', icon: 'MessageCircle', color: '#5865f2', slug: 'discord_webhook' },
    ],
  },
];

export const SEED_CUSTOM_APPS: CustomAppItem[] = [
  {
    id: 'capp_1', name: 'Internal Inventory API', baseUrl: 'https://api.internal.example.com/v2',
    authType: 'API Key', status: 'Published', modulesCount: 4,
    description: 'Private REST integration for stock updates and SKU lookup.',
    jsonSpec: JSON.stringify({ slug: 'inventory_lookup', name: 'Lookup SKU Stock', method: 'GET', endpoint: '/items/{sku}' }, null, 2),
    updatedAt: '2026-12-26',
  },
  {
    id: 'capp_2', name: 'Razorpay Event Helper', baseUrl: 'https://api.razorpay.com/v1',
    authType: 'Basic', status: 'Draft', modulesCount: 2,
    description: 'Custom payout & refund webhook verification module.',
    jsonSpec: JSON.stringify({ slug: 'razorpay_fetch_order', name: 'Fetch Order', method: 'GET', endpoint: '/orders/{order_id}' }, null, 2),
    updatedAt: '2026-12-29',
  },
];

export const SEED_DATA_STRUCTURES: DataStructureRecord[] = [
  {
    id: 'ds_order', name: 'E-commerce Order Schema', format: 'JSON',
    linkedScenarios: 2, linkedStores: 1, updatedAt: '2026-12-28',
    fields: [
      { key: 'order_id', type: 'text', required: true, description: 'Unique order identifier' },
      { key: 'customer_email', type: 'text', required: true },
      { key: 'amount_inr', type: 'number', required: true },
      { key: 'paid', type: 'boolean', required: true },
      { key: 'created_at', type: 'date', required: false },
    ],
  },
  {
    id: 'ds_lead', name: 'Inbound CRM Lead', format: 'JSON',
    linkedScenarios: 1, linkedStores: 1, updatedAt: '2026-12-25',
    fields: [
      { key: 'full_name', type: 'text', required: true },
      { key: 'email', type: 'text', required: true },
      { key: 'phone', type: 'text', required: false },
      { key: 'source', type: 'text', required: false },
    ],
  },
];

export const SEED_DATA_STORES: DataStoreRecord[] = [
  {
    id: 'store_orders', name: 'Processed Orders', structureId: 'ds_order',
    structureName: 'E-commerce Order Schema', storageUsedMb: 1.4, storageQuotaMb: 25,
    columns: ['order_id', 'customer_email', 'amount_inr', 'paid'],
    updatedAt: '2026-12-30',
    rows: [
      { id: 'r1', order_id: 'ORD-10421', customer_email: 'aarav@example.in', amount_inr: 2499, paid: true },
      { id: 'r2', order_id: 'ORD-10422', customer_email: 'neha@example.in', amount_inr: 1299, paid: true },
      { id: 'r3', order_id: 'ORD-10423', customer_email: 'rohit@example.in', amount_inr: 4999, paid: false },
    ],
  },
  {
    id: 'store_leads', name: 'Captured Leads', structureId: 'ds_lead',
    structureName: 'Inbound CRM Lead', storageUsedMb: 0.6, storageQuotaMb: 25,
    columns: ['full_name', 'email', 'source'],
    updatedAt: '2026-12-29',
    rows: [
      { id: 'l1', full_name: 'Priya Verma', email: 'priya@studio.in', source: 'Landing Webhook' },
      { id: 'l2', full_name: 'Karan Mehta', email: 'karan@acme.co', source: 'Instagram DM' },
    ],
  },
];

export const SEED_DEVICES: DeviceAgentRecord[] = [
  {
    id: 'dev_1', name: 'Android Runner (MacroDroid)', platform: 'Android',
    status: 'Online', lastHeartbeat: '18s ago', pairingToken: 'sf_dev_9xK2...pQ8m',
    assignedScenarios: ['Mobile Notification Relay'],
  },
  {
    id: 'dev_2', name: 'Office Windows Desktop', platform: 'Windows',
    status: 'Offline', lastHeartbeat: '4 hours ago', pairingToken: 'sf_dev_4mL7...rT2v',
    assignedScenarios: ['Local CSV Backup Sync'],
  },
];

export const SEED_INCOMPLETE: IncompleteExecutionRecord[] = [
  {
    id: 'inc_1', timestamp: '2026-12-30 09:42 IST', scenarioId: 'demo_1',
    scenarioName: 'Order Sync -> Google Sheets -> Slack', failedModule: 'Slack Webhook',
    errorMessage: 'HTTP 502 Bad Gateway from upstream webhook endpoint',
    retryCount: 2, status: 'Pending',
    payload: { order_id: 'ORD-10423', customer_email: 'rohit@example.in', amount_inr: 4999 },
  },
  {
    id: 'inc_2', timestamp: '2026-12-29 22:18 IST', scenarioId: 'demo_2',
    scenarioName: 'YouTube Shorts Auto-Post', failedModule: 'YouTube Shorts Upload',
    errorMessage: 'OAuth token expiring / quotaExceeded for upload window',
    retryCount: 1, status: 'Pending',
    payload: { title: 'Quick Tip #42', video_url: 'https://example.com/clip42.mp4' },
  },
];

export const SEED_AUDIT_LOGS: AuditLogRecord[] = [
  { id: 'al_1', timestamp: '2026-12-30 10:55 IST', user: 'Owner', action: 'webhook.saved', target: 'Shopify Orders Trigger', details: 'Pinned sample payload (5 fields) for downstream mapping.' },
  { id: 'al_2', timestamp: '2026-12-30 09:12 IST', user: 'Owner', action: 'scenario.edited', target: 'Video Auto-Post Multi-Platform', details: 'Updated Router branch filter for .mp4 streams.' },
  { id: 'al_3', timestamp: '2026-12-29 18:40 IST', user: 'Admin', action: 'connection.created', target: 'Personal Gmail Alerts', details: 'Configured encrypted App Password connection.' },
  { id: 'al_4', timestamp: '2026-12-28 14:20 IST', user: 'Owner', action: 'member.role_changed', target: 'ananya@example.in', details: 'Updated workspace role from Viewer to Member.' },
];

export const SEED_MEMBERS: TeamMemberRecord[] = [
  { id: 'm_1', name: 'Workspace Owner', email: 'owner@sparkflow.app', role: 'owner', lastActive: 'Just now', status: 'Active', avatarColor: '#4f46e5' },
  { id: 'm_2', name: 'Ananya Sharma', email: 'ananya@example.in', role: 'admin', lastActive: '14 mins ago', status: 'Active', avatarColor: '#0ea5e9' },
  { id: 'm_3', name: 'Vikram Patel', email: 'vikram@example.in', role: 'member', lastActive: '2 hours ago', status: 'Active', avatarColor: '#10b981' },
  { id: 'm_4', name: 'Riya Gupta', email: 'riya@example.in', role: 'viewer', lastActive: 'Invited', status: 'Invited', avatarColor: '#f59e0b' },
];

export const SEED_INVOICES: InvoiceRecord[] = [
  { id: 'INV-2026-1201', date: '2026-12-01', amountUsd: 16, amountInr: 1349, taxPct: 18, status: 'Paid', plan: 'Pro Plan (Monthly)' },
  { id: 'INV-2026-1101', date: '2026-11-01', amountUsd: 16, amountInr: 1349, taxPct: 18, status: 'Paid', plan: 'Pro Plan (Monthly)' },
  { id: 'INV-2026-1001', date: '2026-10-01', amountUsd: 16, amountInr: 1349, taxPct: 18, status: 'Paid', plan: 'Pro Plan (Monthly)' },
];

export const SEED_API_TOKENS: ApiTokenRecord[] = [
  { id: 'tok_1', label: 'GitHub Actions Deployer', prefix: 'sf_live_9a2f••••', scopes: ['scenarios:read', 'scenarios:run', 'webhooks:manage'], expiry: '2027-06-30', lastUsed: '25 mins ago', status: 'Active' },
  { id: 'tok_2', label: 'Mobile Runner Agent', prefix: 'sf_live_4c8e••••', scopes: ['webhooks:read', 'logs:read'], expiry: '2027-03-15', lastUsed: '2 days ago', status: 'Active' },
];

export const SEED_VAULT_KEYS: WorkspaceVaultKey[] = [
  { id: 'vk_1', name: 'OPENAI_PRODUCTION_KEY', type: 'API Key', maskedValue: 'sk-proj-••••••••7f9A', usageCount: 4, expiryDate: '2027-08-01', updatedAt: '2026-12-20' },
  { id: 'vk_2', name: 'META_APP_CLIENT_SECRET', type: 'Client Secret', maskedValue: 'eaab9••••••••4d21', usageCount: 3, expiryDate: '2027-02-28', updatedAt: '2026-12-12' },
  { id: 'vk_3', name: 'DEPLOY_WEBHOOK_SECRET', type: 'Env Variable', maskedValue: 'whsec_••••••••b82c', usageCount: 2, expiryDate: 'Never', updatedAt: '2026-12-29' },
];

export const SEED_ORG_SETTINGS: OrgSettingsState = {
  orgName: 'Sparkflow Automation HQ',
  timezone: 'Asia/Kolkata',
  dateFormat: 'DD/MM/YYYY',
  dataResidency: 'ap-south-1 (Mumbai, India)',
  retentionDays: 30,
  ssoEnabled: false,
  enforce2fa: true,
  currency: 'INR',
  devicesModuleEnabled: true,
  webhookNotifyUrl: '',
};
