'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  Play,
  Plus,
  Radio,
  Square,
  X,
} from 'lucide-react';
import { CustomSelect } from '@/components/ui/CustomSelect';
import {
  findCatalogItem,
  resolveModuleIcon,
} from '@/lib/scenarios/catalog';
import {
  createSavedConnection,
  startWebhookListening,
  stopWebhookListening,
  subscribeWebhookListener,
} from '@/lib/scenarios/firestore';
import { makeScenarioId } from '@/lib/scenarios/layout';
import type {
  ModuleCatalogItem,
  SavedConnection,
  ScenarioNode,
  WebhookCaptureState,
} from '@/lib/types';
import type { UpstreamFieldChip } from './FilterPopover';

export interface NodeConfigDrawerProps {
  node: ScenarioNode | null;
  catalog: ModuleCatalogItem[];
  connections: SavedConnection[];
  existingWebhooks: { id: string; label: string }[];
  upstreamFields: UpstreamFieldChip[];
  onClose: () => void;
  onSave: (updated: ScenarioNode) => void;
  onRunNode: (node: ScenarioNode) => void;
  onConnectionAdded: (conn: SavedConnection) => void;
  onNotify: (kind: 'success' | 'error' | 'info', title: string, msg?: string) => void;
  onWebhookCaptured?: (payload: Record<string, unknown>) => void;
}

export function NodeConfigDrawer({
  node,
  catalog,
  connections,
  existingWebhooks,
  upstreamFields,
  onClose,
  onSave,
  onRunNode,
  onConnectionAdded,
  onNotify,
  onWebhookCaptured,
}: NodeConfigDrawerProps) {
  const [label, setLabel] = useState('');
  const [action, setAction] = useState('');
  const [connectionId, setConnectionId] = useState('');
  const [webhookId, setWebhookId] = useState('');
  const [config, setConfig] = useState<Record<string, unknown>>({});
  const [focusedField, setFocusedField] = useState<string | null>(null);

  // Inline "+ Connect new account" shortcut
  const [showNewConn, setShowNewConn] = useState(false);
  const [newConnName, setNewConnName] = useState('');
  const [newConnKey, setNewConnKey] = useState('');
  const [creatingConn, setCreatingConn] = useState(false);

  // Webhook live detection state
  const [capture, setCapture] = useState<WebhookCaptureState | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [listenBusy, setListenBusy] = useState(false);

  const item = useMemo(
    () => (node ? findCatalogItem(catalog, node.moduleId) : undefined),
    [catalog, node]
  );

  useEffect(() => {
    if (!node) return;
    setLabel(node.label);
    setAction(node.action || item?.actions[0]?.id || '');
    setConnectionId(node.connectionId ?? '');
    setWebhookId(node.webhookId ?? '');
    setConfig({ ...(node.config ?? {}) });
    setShowNewConn(false);
    setNewConnName('');
    setNewConnKey('');
    setFocusedField(null);
  }, [node, item]);

  useEffect(() => {
    if (!node || !item?.isWebhook || !webhookId) {
      setCapture(null);
      return;
    }
    const unsub = subscribeWebhookListener(webhookId, (state) => {
      setCapture(state);
      if (state.lastPayload && !state.isListening) {
        onWebhookCaptured?.(state.lastPayload);
      }
    });
    return () => unsub();
  }, [node, item?.isWebhook, webhookId, onWebhookCaptured]);

  if (!node || !item) return null;

  const Icon = resolveModuleIcon(item.icon);
  const actionDef =
    item.actions.find((a) => a.id === action) ?? item.actions[0];

  const matchingConnections = connections.filter(
    (c) => c.app.toLowerCase() === item.app.toLowerCase()
  );

  const webhookOrigin =
    typeof window !== 'undefined' ? window.location.origin : '';
  const webhookUrl = webhookId
    ? `${webhookOrigin}/api/webhook/${webhookId}`
    : '';

  const buildDraftNode = (): ScenarioNode => ({
    ...node,
    label: label.trim() || item.name,
    action: action || item.actions[0]?.id || node.action,
    ...(item.requiresConnection ? { connectionId: connectionId || undefined } : {}),
    ...(item.isWebhook ? { webhookId: webhookId || undefined } : {}),
    config,
  });

  const insertVariable = (token: string) => {
    if (!focusedField) {
      navigator.clipboard?.writeText(token).catch(() => {});
      onNotify('info', 'Copied variable chip', token);
      return;
    }
    setConfig((prev) => {
      const cur = String(prev[focusedField] ?? '');
      return { ...prev, [focusedField]: cur ? `${cur}${token}` : token };
    });
  };

  const handleCopyWebhook = async () => {
    if (!webhookUrl) return;
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopiedUrl(true);
      onNotify('success', 'Webhook URL copied');
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      onNotify('error', 'Copy failed');
    }
  };

  const handleCreateWebhook = () => {
    const newId = makeScenarioId('wh');
    setWebhookId(newId);
    onNotify('success', 'New webhook endpoint generated', newId);
  };

  const handleToggleListen = async () => {
    if (!webhookId) {
      onNotify('error', 'Create or select a webhook first');
      return;
    }
    setListenBusy(true);
    try {
      if (capture?.isListening) {
        await stopWebhookListening(webhookId);
        onNotify('info', 'Stopped listening for webhook payload');
      } else {
        // Clears old caught data immediately so only fresh incoming JSON is detected
        await startWebhookListening(webhookId);
        onNotify('success', 'Listening for new JSON payload', 'Previous captured data cleared.');
      }
    } catch (err) {
      onNotify('error', 'Could not update listener', err instanceof Error ? err.message : undefined);
    } finally {
      setListenBusy(false);
    }
  };

  const handleSaveNewConnection = async () => {
    if (!newConnName.trim()) {
      onNotify('error', 'Connection name is required');
      return;
    }
    setCreatingConn(true);
    try {
      const created = await createSavedConnection({
        app: item.app,
        name: newConnName.trim(),
        apiKey: newConnKey.trim() || undefined,
      });
      onConnectionAdded(created);
      setConnectionId(created.id);
      setShowNewConn(false);
      setNewConnName('');
      setNewConnKey('');
      onNotify('success', 'Connection saved', created.name);
    } catch (err) {
      onNotify('error', 'Failed to save connection', err instanceof Error ? err.message : undefined);
    } finally {
      setCreatingConn(false);
    }
  };

  return (
    <aside
      aria-label="Module configuration drawer"
      className="fixed bottom-0 right-0 top-14 z-[60] flex w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Header */}
      <div className="flex items-start gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <span
          style={{ backgroundColor: item.color }}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
        >
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            aria-label="Module label"
            className="w-full rounded-lg border border-transparent bg-transparent px-1 py-0.5 text-sm font-bold text-slate-900 hover:border-slate-200 focus:border-indigo-500 focus:bg-slate-50 focus:outline-none dark:text-slate-100 dark:hover:border-slate-700 dark:focus:bg-slate-950"
          />
          <p className="px-1 text-[11px] text-slate-500 dark:text-slate-400">
            {item.app} · {item.group}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close drawer"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-xs">
        {/* Action Picker */}
        <div>
          <label className="mb-1.5 block font-semibold text-slate-700 dark:text-slate-300">
            Action / Operation
          </label>
          <CustomSelect
            value={action}
            onChange={(v) => setAction(v)}
            options={item.actions.map((a) => ({
              value: a.id,
              label: a.label,
              description: a.description,
            }))}
          />
        </div>

        {/* Saved Connection Picker */}
        {item.requiresConnection && (
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
            <label className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
              <KeyRound className="h-3.5 w-3.5 text-amber-500" />
              Saved Connection
            </label>
            <CustomSelect
              value={connectionId}
              onChange={(v) => setConnectionId(v)}
              placeholder={`Select a ${item.app} connection`}
              emptyLabel={`No saved ${item.app} connections yet`}
              options={matchingConnections.map((c) => ({
                value: c.id,
                label: c.name,
                badge: c.status,
              }))}
              footerAction={{
                label: `+ Connect new ${item.app} account`,
                onClick: () => setShowNewConn(true),
                icon: <Plus className="h-3.5 w-3.5" />,
              }}
            />
            {showNewConn && (
              <div className="space-y-2 rounded-xl border border-indigo-500/30 bg-white p-3 dark:bg-slate-900">
                <input
                  value={newConnName}
                  onChange={(e) => setNewConnName(e.target.value)}
                  placeholder={`Connection label (e.g. Personal ${item.app})`}
                  className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="password"
                  value={newConnKey}
                  onChange={(e) => setNewConnKey(e.target.value)}
                  placeholder="API Key / Bot Token (stored safely as metadata hint)"
                  className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono text-[11px] focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
                />
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowNewConn(false)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold dark:border-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={creatingConn}
                    onClick={() => void handleSaveNewConnection()}
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1 text-[11px] font-semibold text-white"
                  >
                    {creatingConn && <Loader2 className="h-3 w-3 animate-spin" />}
                    Save
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Webhook Trigger Controls */}
        {item.isWebhook && (
          <div className="space-y-3 rounded-xl border border-violet-500/25 bg-violet-500/5 p-3.5 dark:border-violet-500/30">
            <div>
              <label className="mb-1.5 block font-semibold text-slate-800 dark:text-slate-200">
                Webhook Endpoint
              </label>
              <CustomSelect
                value={webhookId}
                onChange={(v) => setWebhookId(v)}
                placeholder="Select or create webhook"
                options={[
                  ...(webhookId && !existingWebhooks.some((w) => w.id === webhookId)
                    ? [{ value: webhookId, label: `Current (${webhookId.slice(0, 12)})` }]
                    : []),
                  ...existingWebhooks.map((w) => ({
                    value: w.id,
                    label: w.label,
                    description: w.id,
                  })),
                ]}
                footerAction={{
                  label: 'Generate new Webhook URL',
                  onClick: handleCreateWebhook,
                  icon: <Plus className="h-3.5 w-3.5" />,
                }}
              />
            </div>

            {webhookUrl && (
              <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 dark:border-slate-700 dark:bg-slate-950">
                <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-slate-600 dark:text-slate-300">
                  {webhookUrl}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyWebhook()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-500" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> Copy
                    </>
                  )}
                </button>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-950">
              <div className="flex items-center gap-2">
                <Radio
                  className={`h-4 w-4 ${
                    capture?.isListening
                      ? 'animate-pulse text-emerald-500'
                      : 'text-slate-400'
                  }`}
                />
                <div>
                  <p className="text-[11px] font-bold text-slate-800 dark:text-slate-100">
                    {capture?.isListening
                      ? 'Listening for new JSON...'
                      : capture?.lastPayload
                        ? 'Payload captured'
                        : 'Ready to detect payload'}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Clears old data immediately when clicked.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={listenBusy || !webhookId}
                onClick={() => void handleToggleListen()}
                className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[10px] font-bold transition disabled:opacity-50 ${
                  capture?.isListening
                    ? 'bg-rose-600 text-white hover:bg-rose-700'
                    : 'bg-violet-600 text-white hover:bg-violet-700'
                }`}
              >
                {capture?.isListening ? (
                  <>
                    <Square className="h-3 w-3" /> Stop
                  </>
                ) : (
                  <>
                    <Radio className="h-3 w-3" /> Detect new
                  </>
                )}
              </button>
            </div>

            {capture?.lastPayload && (
              <pre className="max-h-32 overflow-auto rounded-xl bg-slate-950 p-2.5 font-mono text-[10px] text-emerald-300">
                {JSON.stringify(capture.lastPayload, null, 2)}
              </pre>
            )}
          </div>
        )}

        {/* Dynamic Action Input Fields */}
        {actionDef && actionDef.fields.length > 0 && (
          <div className="space-y-3">
            {actionDef.fields.map((field) => {
              if (field.showIf) {
                const actual = String(config[field.showIf.key] ?? '');
                const allowed = Array.isArray(field.showIf.equals)
                  ? field.showIf.equals
                  : [field.showIf.equals];
                if (!allowed.includes(actual)) return null;
              }

              const rawVal = config[field.key] ?? field.defaultValue ?? '';

              if (field.type === 'select') {
                return (
                  <div key={field.key}>
                    <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                      {field.label}
                      {field.required && <span className="ml-0.5 text-rose-500">*</span>}
                    </label>
                    <CustomSelect
                      value={String(rawVal)}
                      onChange={(val) =>
                        setConfig((prev) => ({ ...prev, [field.key]: val }))
                      }
                      options={(field.options ?? []).map((o) => ({
                        value: o.value,
                        label: o.label,
                        description: o.description,
                      }))}
                    />
                  </div>
                );
              }

              if (field.type === 'toggle') {
                const checked = Boolean(rawVal);
                return (
                  <label
                    key={field.key}
                    className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-950"
                  >
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {field.label}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={checked}
                      onClick={() =>
                        setConfig((prev) => ({ ...prev, [field.key]: !checked }))
                      }
                      className={`relative h-5 w-9 rounded-full transition ${
                        checked ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${
                          checked ? 'left-0.5 translate-x-4' : 'left-0.5'
                        }`}
                      />
                    </button>
                  </label>
                );
              }

              if (field.type === 'textarea' || field.type === 'json') {
                return (
                  <div key={field.key}>
                    <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                      {field.label}
                      {field.required && <span className="ml-0.5 text-rose-500">*</span>}
                    </label>
                    <textarea
                      rows={field.type === 'json' ? 4 : 3}
                      value={String(rawVal)}
                      onFocus={() => setFocusedField(field.key)}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      placeholder={field.placeholder}
                      className={`w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:focus:bg-slate-900 ${
                        field.type === 'json' ? 'font-mono text-[11px]' : ''
                      }`}
                    />
                  </div>
                );
              }

              return (
                <div key={field.key}>
                  <label className="mb-1 block font-semibold text-slate-700 dark:text-slate-300">
                    {field.label}
                    {field.required && <span className="ml-0.5 text-rose-500">*</span>}
                  </label>
                  <input
                    type={
                      field.type === 'password'
                        ? 'password'
                        : field.type === 'number'
                          ? 'number'
                          : field.type === 'url'
                            ? 'url'
                            : 'text'
                    }
                    value={String(rawVal)}
                    onFocus={() => setFocusedField(field.key)}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        [field.key]:
                          field.type === 'number' ? Number(e.target.value) : e.target.value,
                      }))
                    }
                    placeholder={field.placeholder}
                    className={`h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:focus:bg-slate-900 ${
                      field.type === 'url' || field.type === 'password' ? 'font-mono text-[11px]' : ''
                    }`}
                  />
                </div>
              );
            })}
          </div>
        )}

        {/* Clickable Variable / Field Mapping Chips */}
        {upstreamFields.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Field Mapping {focusedField ? `→ ${focusedField}` : '(click a field first)'}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {upstreamFields.map((chip) => (
                <button
                  key={chip.token}
                  type="button"
                  onClick={() => insertVariable(chip.token)}
                  className="rounded-lg border border-indigo-200 bg-white px-2 py-1 font-mono text-[10px] font-semibold text-indigo-700 transition hover:border-indigo-500 hover:bg-indigo-50 dark:border-indigo-500/30 dark:bg-slate-900 dark:text-indigo-300 dark:hover:bg-indigo-500/15"
                >
                  {chip.nodeLabel}.{chip.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="flex items-center justify-between gap-2 border-t border-slate-200 px-5 py-3.5 dark:border-slate-800">
        <button
          type="button"
          onClick={() => {
            const draft = buildDraftNode();
            onSave(draft);
            onRunNode(draft);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
        >
          <Play className="h-3.5 w-3.5" /> Run module
        </button>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(buildDraftNode());
              onClose();
            }}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            Save
          </button>
        </div>
      </div>
    </aside>
  );
}
