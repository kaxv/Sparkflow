import {
  Braces,
  Calculator,
  Calendar,
  Clock,
  Filter,
  GitBranch,
  Globe,
  Layers,
  Mail,
  Repeat,
  Send,
  Share2,
  ShieldAlert,
  Table2,
  Timer,
  Webhook,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type {
  ModuleCatalogItem,
  ModuleDefinition,
  SavedConnection,
  ScenarioNode,
} from '@/lib/types';

export const SCENARIO_ICON_MAP: Record<string, LucideIcon> = {
  Webhook,
  Calendar,
  Globe,
  Braces,
  Calculator,
  GitBranch,
  Filter,
  Repeat,
  Layers,
  Timer,
  Clock,
  ShieldAlert,
  Send,
  Mail,
  Table2,
  Share2,
  Zap,
};

export function resolveModuleIcon(iconName?: string): LucideIcon {
  if (!iconName) return Zap;
  return SCENARIO_ICON_MAP[iconName] ?? Zap;
}

export const BUILTIN_MODULE_CATALOG: ModuleCatalogItem[] = [
  // ---- TRIGGERS ----
  {
    moduleId: 'custom_webhook',
    app: 'Webhook',
    name: 'Custom Webhook',
    description: 'Trigger immediately when a JSON payload hits your unique webhook URL.',
    group: 'Triggers',
    nodeType: 'trigger',
    icon: 'Webhook',
    color: '#7c3aed',
    isWebhook: true,
    actions: [
      {
        id: 'watch_webhook',
        label: 'Watch Webhook (JSON)',
        description: 'Single-read JSON POST/PUT webhook receiver.',
        fields: [
          {
            key: 'responseMode',
            label: 'Response Mode',
            type: 'select',
            defaultValue: 'after_complete',
            options: [
              { label: 'Return Full Run Summary', value: 'after_complete' },
              { label: 'Immediate 200 JSON Ack', value: 'quick_ack' },
            ],
          },
          {
            key: 'webhookSecret',
            label: 'Verification Secret (optional)',
            type: 'password',
            placeholder: 'Optional x-webhook-secret / HMAC key',
          },
          {
            key: 'customResponse',
            label: 'Custom JSON Ack Body',
            type: 'json',
            placeholder: '{"received": true}',
            showIf: { key: 'responseMode', equals: 'quick_ack' },
          },
        ],
        outputs: [
          { key: 'method', label: 'HTTP Method', type: 'string' },
          { key: 'received_at', label: 'Received At', type: 'string' },
          { key: 'webhook_type', label: 'Webhook Type', type: 'string' },
        ],
      },
    ],
  },
  {
    moduleId: 'schedule_trigger',
    app: 'Schedule',
    name: 'Schedule Trigger',
    description: 'Run this scenario automatically on an interval, daily time, or cron schedule.',
    group: 'Triggers',
    nodeType: 'trigger',
    icon: 'Calendar',
    color: '#0ea5e9',
    isSchedule: true,
    actions: [
      {
        id: 'on_schedule',
        label: 'Run on Schedule',
        description: 'Fires automatically using the scenario schedule toolbar setting.',
        fields: [
          {
            key: 'payloadJson',
            label: 'Initial Input Payload (optional JSON)',
            type: 'json',
            placeholder: '{"source": "schedule"}',
          },
        ],
        outputs: [
          { key: 'triggered_at', label: 'Triggered At', type: 'string' },
          { key: 'schedule', label: 'Schedule Label', type: 'string' },
        ],
      },
    ],
  },

  // ---- FLOW CONTROL ----
  {
    moduleId: 'flow_router',
    app: 'Flow Control',
    name: 'Router',
    description: 'Split flow into multiple conditional branches with independent paths.',
    group: 'Flow Control',
    nodeType: 'router',
    icon: 'GitBranch',
    color: '#10b981',
    isRouter: true,
    actions: [
      {
        id: 'split_routes',
        label: 'Split Branches',
        description: 'Routes incoming bundles down matching branch filter rules.',
        fields: [
          {
            key: 'stopOnFirstMatch',
            label: 'Stop after first matching branch',
            type: 'toggle',
            defaultValue: false,
          },
        ],
        outputs: [
          { key: 'branch_count', label: 'Branch Count', type: 'number' },
          { key: 'routed_at', label: 'Routed At', type: 'string' },
        ],
      },
    ],
  },
  {
    moduleId: 'flow_filter_hint',
    app: 'Flow Control',
    name: 'Filter (Connector Rule)',
    description: 'Attach conditional AND/OR filter rules directly on any connector wire.',
    group: 'Flow Control',
    nodeType: 'utility',
    icon: 'Filter',
    color: '#6366f1',
    isFilterHelper: true,
    actions: [
      {
        id: 'filter_wire',
        label: 'Wire Filter Rule',
        description: 'Filters run directly on connector lines between modules.',
        fields: [],
        outputs: [],
      },
    ],
  },
  {
    moduleId: 'flow_iterator',
    app: 'Flow Control',
    name: 'Iterator',
    description: 'Unpack an array field into individual items for downstream modules.',
    group: 'Flow Control',
    nodeType: 'utility',
    icon: 'Repeat',
    color: '#14b8a6',
    actions: [
      {
        id: 'iterate_array',
        label: 'Split Array into Items',
        description: 'Reads an array and outputs item count and first/last metadata.',
        fields: [
          {
            key: 'arrayPath',
            label: 'Array Field',
            type: 'text',
            required: true,
            placeholder: '{{trigger.items}}',
          },
        ],
        outputs: [
          { key: 'item', label: 'Current Item', type: 'object' },
          { key: 'index', label: 'Item Index', type: 'number' },
          { key: 'total', label: 'Total Items', type: 'number' },
        ],
      },
    ],
  },
  {
    moduleId: 'flow_aggregator',
    app: 'Flow Control',
    name: 'Aggregator',
    description: 'Combine multiple bundles into a single structured array or text summary.',
    group: 'Flow Control',
    nodeType: 'utility',
    icon: 'Layers',
    color: '#06b6d4',
    actions: [
      {
        id: 'array_aggregator',
        label: 'Array Aggregator',
        description: 'Groups upstream fields into a single JSON array.',
        fields: [
          {
            key: 'targetKey',
            label: 'Output Array Key',
            type: 'text',
            defaultValue: 'items',
            required: true,
          },
          {
            key: 'sourceValue',
            label: 'Value Template',
            type: 'textarea',
            placeholder: '{{node.title}}',
          },
        ],
        outputs: [
          { key: 'items', label: 'Aggregated Array', type: 'array' },
          { key: 'count', label: 'Item Count', type: 'number' },
        ],
      },
    ],
  },
  {
    moduleId: 'flow_sleep',
    app: 'Flow Control',
    name: 'Sleep / Delay',
    description: 'Pause execution for a specified number of seconds before continuing.',
    group: 'Flow Control',
    nodeType: 'utility',
    icon: 'Timer',
    color: '#f59e0b',
    actions: [
      {
        id: 'sleep_seconds',
        label: 'Delay Seconds',
        description: 'Wait up to 300 seconds (short wait in live browser test runs).',
        fields: [
          {
            key: 'seconds',
            label: 'Delay (seconds)',
            type: 'number',
            required: true,
            defaultValue: 5,
            placeholder: '5',
          },
        ],
        outputs: [
          { key: 'waited_ms', label: 'Waited (ms)', type: 'number' },
          { key: 'resumed_at', label: 'Resumed At', type: 'string' },
        ],
      },
    ],
  },
  {
    moduleId: 'flow_error_handler',
    app: 'Flow Control',
    name: 'Error Handler',
    description: 'Configure Retry, Ignore, Resume, or Stop handling when a step fails.',
    group: 'Flow Control',
    nodeType: 'utility',
    icon: 'ShieldAlert',
    color: '#ef4444',
    actions: [
      {
        id: 'handle_error',
        label: 'Catch & Handle Error',
        description: 'Defines fallback behavior for errors routed here.',
        fields: [
          {
            key: 'strategy',
            label: 'Error Strategy',
            type: 'select',
            defaultValue: 'retry',
            required: true,
            options: [
              { label: 'Retry automatically', value: 'retry' },
              { label: 'Ignore & continue', value: 'ignore' },
              { label: 'Resume with fallback', value: 'resume' },
              { label: 'Stop scenario immediately', value: 'stop' },
            ],
          },
          {
            key: 'maxRetries',
            label: 'Max Retries',
            type: 'number',
            defaultValue: 2,
            showIf: { key: 'strategy', equals: 'retry' },
          },
          {
            key: 'fallbackValue',
            label: 'Fallback JSON / Value',
            type: 'textarea',
            placeholder: '{"status":"recovered"}',
            showIf: { key: 'strategy', equals: 'resume' },
          },
        ],
        outputs: [
          { key: 'strategy', label: 'Strategy Applied', type: 'string' },
          { key: 'recovered', label: 'Recovered Flag', type: 'boolean' },
        ],
      },
    ],
  },

  // ---- UTILITIES ----
  {
    moduleId: 'http_request',
    app: 'HTTP',
    name: 'HTTP Request',
    description: 'Make a REST API request (GET, POST, PUT, PATCH, DELETE) with custom headers and JSON body.',
    group: 'Utilities',
    nodeType: 'action',
    icon: 'Globe',
    color: '#2563eb',
    actions: [
      {
        id: 'make_request',
        label: 'Make a Request',
        description: 'Calls any HTTPS endpoint and parses JSON/text safely in one read.',
        fields: [
          {
            key: 'method',
            label: 'HTTP Method',
            type: 'select',
            defaultValue: 'POST',
            required: true,
            options: [
              { label: 'GET', value: 'GET' },
              { label: 'POST', value: 'POST' },
              { label: 'PUT', value: 'PUT' },
              { label: 'PATCH', value: 'PATCH' },
              { label: 'DELETE', value: 'DELETE' },
            ],
          },
          {
            key: 'url',
            label: 'Endpoint URL',
            type: 'url',
            required: true,
            placeholder: 'https://api.example.com/v1/endpoint',
          },
          {
            key: 'headersJson',
            label: 'Headers (JSON)',
            type: 'json',
            placeholder: '{"Content-Type":"application/json"}',
          },
          {
            key: 'body',
            label: 'Request Body',
            type: 'textarea',
            placeholder: '{"title":"{{node.title}}"}',
            showIf: { key: 'method', equals: ['POST', 'PUT', 'PATCH'] },
          },
          {
            key: 'timeoutSec',
            label: 'Timeout (seconds)',
            type: 'number',
            defaultValue: 20,
          },
        ],
        outputs: [
          { key: 'status', label: 'HTTP Status Code', type: 'number' },
          { key: 'ok', label: 'Is 2xx OK', type: 'boolean' },
          { key: 'json', label: 'Parsed JSON Body', type: 'object' },
          { key: 'text', label: 'Raw Text Body', type: 'string' },
        ],
      },
    ],
  },
  {
    moduleId: 'json_helper',
    app: 'JSON',
    name: 'JSON Parser / Formatter',
    description: 'Parse a JSON string into structured fields or stringify an object.',
    group: 'Utilities',
    nodeType: 'utility',
    icon: 'Braces',
    color: '#8b5cf6',
    actions: [
      {
        id: 'parse_json',
        label: 'Parse JSON',
        description: 'Converts a JSON string into mapped keys.',
        fields: [
          {
            key: 'jsonString',
            label: 'JSON String',
            type: 'textarea',
            required: true,
            placeholder: '{{trigger.payload}}',
          },
        ],
        outputs: [
          { key: 'parsed', label: 'Parsed Object', type: 'object' },
          { key: 'keys', label: 'Top-Level Keys', type: 'array' },
        ],
      },
      {
        id: 'format_json',
        label: 'Create / Format JSON',
        description: 'Creates clean pretty-printed JSON from fields.',
        fields: [
          {
            key: 'template',
            label: 'JSON Template',
            type: 'json',
            required: true,
            placeholder: '{"title":"{{trigger.title}}","ok":true}',
          },
        ],
        outputs: [
          { key: 'json', label: 'JSON Object', type: 'object' },
          { key: 'stringified', label: 'JSON String', type: 'string' },
        ],
      },
    ],
  },
  {
    moduleId: 'text_math_helper',
    app: 'Tools',
    name: 'Text / Math Helper',
    description: 'Transform strings (trim, case, replace, clean markdown) or evaluate basic math.',
    group: 'Utilities',
    nodeType: 'utility',
    icon: 'Calculator',
    color: '#64748b',
    actions: [
      {
        id: 'transform_text',
        label: 'Transform Text',
        description: 'Clean, trim, uppercase, lowercase, or replace text.',
        fields: [
          {
            key: 'input',
            label: 'Input Text',
            type: 'textarea',
            required: true,
            placeholder: '{{trigger.title}}',
          },
          {
            key: 'operation',
            label: 'Operation',
            type: 'select',
            defaultValue: 'strip_markdown',
            options: [
              { label: 'Strip Markdown & Hashtags', value: 'strip_markdown' },
              { label: 'Trim Whitespace', value: 'trim' },
              { label: 'UPPERCASE', value: 'upper' },
              { label: 'lowercase', value: 'lower' },
              { label: 'Replace Substring', value: 'replace' },
            ],
          },
          {
            key: 'find',
            label: 'Find Text',
            type: 'text',
            showIf: { key: 'operation', equals: 'replace' },
          },
          {
            key: 'replaceWith',
            label: 'Replace With',
            type: 'text',
            showIf: { key: 'operation', equals: 'replace' },
          },
        ],
        outputs: [
          { key: 'result', label: 'Transformed Text', type: 'string' },
          { key: 'length', label: 'Character Length', type: 'number' },
        ],
      },
      {
        id: 'calculate_math',
        label: 'Basic Math',
        description: 'Add, subtract, multiply, or divide two numeric values.',
        fields: [
          { key: 'a', label: 'Value A', type: 'text', required: true, placeholder: '10' },
          {
            key: 'op',
            label: 'Operator',
            type: 'select',
            defaultValue: 'add',
            options: [
              { label: 'Add (+)', value: 'add' },
              { label: 'Subtract (-)', value: 'sub' },
              { label: 'Multiply (*)', value: 'mul' },
              { label: 'Divide (/)', value: 'div' },
            ],
          },
          { key: 'b', label: 'Value B', type: 'text', required: true, placeholder: '5' },
        ],
        outputs: [{ key: 'result', label: 'Numeric Result', type: 'number' }],
      },
    ],
  },

  // ---- CONNECTED APPS (Dynamic schemas — require real personal connection/credentials) ----
  {
    moduleId: 'telegram_bot',
    app: 'Telegram',
    name: 'Telegram Bot',
    description: 'Send messages, photos, or videos to a Telegram chat, channel, or forum topic thread.',
    group: 'Connected Apps',
    nodeType: 'action',
    icon: 'Send',
    color: '#0088cc',
    requiresConnection: true,
    actions: [
      {
        id: 'send_message',
        label: 'Send Message',
        description: 'Posts a message via Telegram Bot API.',
        fields: [
          { key: 'chatId', label: 'Chat ID', type: 'text', required: true, placeholder: '-1001234567890' },
          { key: 'threadId', label: 'Forum Topic Thread ID (optional)', type: 'text', placeholder: 'e.g. 2 or 8' },
          { key: 'text', label: 'Message Text', type: 'textarea', required: true, placeholder: '{{trigger.title}}' },
        ],
        outputs: [
          { key: 'message_id', label: 'Message ID', type: 'number' },
          { key: 'ok', label: 'Sent OK', type: 'boolean' },
        ],
      },
      {
        id: 'send_media',
        label: 'Send Video / Photo URL',
        description: 'Sends a remote HTTPS media URL with caption.',
        fields: [
          { key: 'chatId', label: 'Chat ID', type: 'text', required: true, placeholder: '-1001234567890' },
          { key: 'mediaType', label: 'Media Type', type: 'select', defaultValue: 'video', options: [{ label: 'Video', value: 'video' }, { label: 'Photo', value: 'photo' }] },
          { key: 'mediaUrl', label: 'Media HTTPS URL', type: 'url', required: true, placeholder: '{{trigger.video_url}}' },
          { key: 'caption', label: 'Caption', type: 'textarea', placeholder: '{{trigger.title}}' },
        ],
        outputs: [
          { key: 'message_id', label: 'Message ID', type: 'number' },
          { key: 'ok', label: 'Sent OK', type: 'boolean' },
        ],
      },
    ],
  },
  {
    moduleId: 'google_sheets',
    app: 'Google Sheets',
    name: 'Google Sheets',
    description: 'Append or update rows in a personal Google Sheet.',
    group: 'Connected Apps',
    nodeType: 'action',
    icon: 'Table2',
    color: '#0f9d58',
    requiresConnection: true,
    actions: [
      {
        id: 'append_row',
        label: 'Append Row',
        description: 'Adds a new row to the selected sheet tab.',
        fields: [
          { key: 'spreadsheetId', label: 'Spreadsheet ID', type: 'text', required: true, placeholder: '1BxiMVs0XRA...' },
          { key: 'sheetName', label: 'Sheet Tab Name', type: 'text', required: true, defaultValue: 'Sheet1' },
          { key: 'valuesJson', label: 'Row Values (JSON array or object)', type: 'json', required: true, placeholder: '["{{trigger.title}}","{{trigger.received_at}}"]' },
        ],
        outputs: [
          { key: 'updatedRange', label: 'Updated Range', type: 'string' },
          { key: 'rowNumber', label: 'Appended Row #', type: 'number' },
        ],
      },
    ],
  },
  {
    moduleId: 'email_smtp',
    app: 'Email / SMTP',
    name: 'Email / SMTP',
    description: 'Send transactional alerts or personal digests via configured email API / SMTP.',
    group: 'Connected Apps',
    nodeType: 'action',
    icon: 'Mail',
    color: '#ea580c',
    requiresConnection: true,
    actions: [
      {
        id: 'send_email',
        label: 'Send Email',
        description: 'Sends an email message using saved credentials.',
        fields: [
          { key: 'to', label: 'To Email', type: 'text', required: true, placeholder: 'you@example.com' },
          { key: 'subject', label: 'Subject', type: 'text', required: true, placeholder: 'Alert: {{trigger.title}}' },
          { key: 'body', label: 'Body', type: 'textarea', required: true, placeholder: 'Workflow payload details...' },
        ],
        outputs: [
          { key: 'message_id', label: 'Message ID', type: 'string' },
          { key: 'accepted', label: 'Accepted', type: 'boolean' },
        ],
      },
    ],
  },
  {
    moduleId: 'social_api',
    app: 'Social APIs',
    name: 'Social Publishing API',
    description: 'Publish posts, reels, or pins using your connected social account credentials.',
    group: 'Connected Apps',
    nodeType: 'action',
    icon: 'Share2',
    color: '#db2777',
    requiresConnection: true,
    actions: [
      {
        id: 'publish_post',
        label: 'Publish Post / Reel',
        description: 'Sends a publishing payload to your connected social platform.',
        fields: [
          {
            key: 'platform',
            label: 'Platform',
            type: 'select',
            defaultValue: 'facebook',
            options: [
              { label: 'Facebook Page', value: 'facebook' },
              { label: 'Instagram Reels', value: 'instagram' },
              { label: 'Pinterest Pin', value: 'pinterest' },
              { label: 'YouTube Shorts', value: 'youtube' },
            ],
          },
          { key: 'targetId', label: 'Page / Board / Channel ID', type: 'text', required: true },
          { key: 'title', label: 'Title / Caption', type: 'textarea', required: true, placeholder: '{{trigger.title}}' },
          { key: 'mediaUrl', label: 'Media HTTPS URL', type: 'url', placeholder: '{{trigger.video_url}}' },
        ],
        outputs: [
          { key: 'post_id', label: 'Published ID', type: 'string' },
          { key: 'url', label: 'Post URL', type: 'url' },
        ],
      },
    ],
  },
];

export function mergeDynamicModules(
  registryDocs: ModuleDefinition[],
  connections: SavedConnection[]
): ModuleCatalogItem[] {
  const map = new Map<string, ModuleCatalogItem>();
  for (const item of BUILTIN_MODULE_CATALOG) {
    map.set(item.moduleId, item);
  }

  for (const doc of registryDocs) {
    if (!doc || !doc.slug || doc.is_active === false) continue;
    if (map.has(doc.slug)) continue;
    const isTrigger = doc.category === 'trigger';
    const isFlow = doc.category === 'flow';
    map.set(doc.slug, {
      moduleId: doc.slug,
      app: doc.name || doc.slug,
      name: doc.name || doc.slug,
      description: doc.description || 'Custom registered module',
      group: isTrigger ? 'Triggers' : isFlow ? 'Flow Control' : 'Connected Apps',
      nodeType: isTrigger ? 'trigger' : isFlow ? (doc.slug.includes('router') ? 'router' : 'utility') : 'action',
      icon: doc.icon || 'Zap',
      color: doc.color || '#6366f1',
      requiresConnection: false,
      actions: [
        {
          id: doc.slug,
          label: doc.name || doc.slug,
          description: doc.description || 'Dynamic HTTP module',
          fields: (Array.isArray(doc.config_schema) ? doc.config_schema : []).map((f) => ({
            key: f.key,
            label: f.label || f.key,
            type:
              f.type === 'password_encrypted'
                ? 'password'
                : f.type === 'textarea' || f.type === 'number' || f.type === 'url' || f.type === 'select' || f.type === 'toggle' || f.type === 'json'
                  ? f.type
                  : 'text',
            required: Boolean(f.required),
            placeholder: f.placeholder,
            description: f.description,
            defaultValue: f.default_value,
            options: Array.isArray(f.options)
              ? f.options.map((opt) =>
                  typeof opt === 'string' ? { label: opt, value: opt } : opt
                )
              : undefined,
          })),
          outputs: (Array.isArray(doc.output_fields) ? doc.output_fields : []).map((o) => ({
            key: o.key,
            label: o.label || o.key,
            type: o.type || 'string',
          })),
        },
      ],
    });
  }

  // Ensure any saved connection app not listed above is discoverable in Connected Apps
  for (const conn of connections) {
    const key = conn.app.toLowerCase().replace(/[^a-z0-9_]+/g, '_');
    const alreadyExists = Array.from(map.values()).some(
      (m) => m.app.toLowerCase() === conn.app.toLowerCase() || m.moduleId === key
    );
    if (!alreadyExists && key) {
      map.set(key, {
        moduleId: key,
        app: conn.app,
        name: conn.app,
        description: `Connected integration: ${conn.name}`,
        group: 'Connected Apps',
        nodeType: 'action',
        icon: 'Zap',
        color: '#6366f1',
        requiresConnection: true,
        actions: [
          {
            id: 'custom_call',
            label: 'Execute Action',
            description: `Calls ${conn.app} using saved credentials.`,
            fields: [
              { key: 'payloadJson', label: 'Action Payload (JSON)', type: 'json', placeholder: '{}' },
            ],
            outputs: [{ key: 'result', label: 'Result', type: 'object' }],
          },
        ],
      });
    }
  }

  return Array.from(map.values());
}

export function findCatalogItem(
  catalog: ModuleCatalogItem[],
  moduleId: string
): ModuleCatalogItem | undefined {
  return catalog.find((c) => c.moduleId === moduleId);
}

export function getNodeActionDef(
  catalog: ModuleCatalogItem[],
  node: Pick<ScenarioNode, 'moduleId' | 'action'>
) {
  const item = findCatalogItem(catalog, node.moduleId);
  if (!item) return undefined;
  return item.actions.find((a) => a.id === node.action) ?? item.actions[0];
}

export function isNodeConfigIncomplete(
  catalog: ModuleCatalogItem[],
  node: ScenarioNode
): boolean {
  const item = findCatalogItem(catalog, node.moduleId);
  if (!item) return false;
  if (item.requiresConnection && !node.connectionId) return true;
  if (item.isWebhook && !node.webhookId) return true;
  const actionDef = getNodeActionDef(catalog, node);
  if (!actionDef) return false;

  for (const field of actionDef.fields) {
    if (!field.required) continue;
    if (field.showIf) {
      const actual = String(node.config?.[field.showIf.key] ?? '');
      const allowed = Array.isArray(field.showIf.equals)
        ? field.showIf.equals
        : [field.showIf.equals];
      if (!allowed.includes(actual)) continue;
    }
    const val = node.config?.[field.key];
    if (val === undefined || val === null || String(val).trim() === '') {
      return true;
    }
  }
  return false;
}
