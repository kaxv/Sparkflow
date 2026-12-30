'use client';
import { useState } from 'react';
import { Copy, KeyRound, Plus, RefreshCw, Smartphone, Trash2, Wifi, WifiOff, X } from 'lucide-react';
import type { DeviceAgentRecord } from '@/lib/workspace-types';
import { ConfirmModal } from './ConfirmModal';
import { CustomSelect } from './CustomSelect';
import { useWorkspace } from './WorkspaceProvider';

function makeToken() {
  return `sf_dev_${Math.random().toString(36).slice(2, 10)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function DevicesClient() {
  const { devices, orgSettings, updateState, pushToast, canEdit } = useWorkspace();
  const [addOpen, setAddOpen] = useState(false);
  const [devName, setDevName] = useState('');
  const [platform, setPlatform] = useState<DeviceAgentRecord['platform']>('Android');
  const [scenarioLabel, setScenarioLabel] = useState('');
  const [generatedToken, setGeneratedToken] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeviceAgentRecord | null>(null);

  function addDevice(e: React.FormEvent) {
    e.preventDefault();
    if (!devName.trim()) { pushToast('error', 'Device name is required'); return; }
    const tok = makeToken();
    const rec: DeviceAgentRecord = {
      id: `dev_${Date.now()}`,
      name: devName.trim(),
      platform,
      status: 'Offline',
      lastHeartbeat: 'Awaiting pairing',
      pairingToken: `${tok.slice(0, 12)}...${tok.slice(-4)}`,
      assignedScenarios: scenarioLabel.trim() ? [scenarioLabel.trim()] : [],
    };
    updateState((prev) => ({ ...prev, devices: [rec, ...prev.devices] }));
    setGeneratedToken(tok);
    setDevName('');
    setScenarioLabel('');
    pushToast('success', 'Device Registered', 'Copy the pairing token to connect your agent.');
  }

  function pingDevice(d: DeviceAgentRecord) {
    updateState((prev) => ({
      ...prev,
      devices: prev.devices.map((x) =>
        x.id === d.id ? { ...x, status: 'Online', lastHeartbeat: 'Just now' } : x
      ),
    }));
    pushToast('success', 'Heartbeat Verified', `${d.name} is online.`);
  }

  function regenerateToken(d: DeviceAgentRecord) {
    const tok = makeToken();
    updateState((prev) => ({
      ...prev,
      devices: prev.devices.map((x) =>
        x.id === d.id ? { ...x, pairingToken: `${tok.slice(0, 12)}...${tok.slice(-4)}` } : x
      ),
    }));
    navigator.clipboard.writeText(tok).catch(() => {});
    pushToast('info', 'Pairing Token Rotated', 'New token copied to clipboard.');
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-sm font-bold">Devices &amp; Local Agents ({devices.length})</h2>
          <p className="text-xs text-slate-500">
            Pair Android runners or desktop agents to trigger scenarios locally. Optional module — toggleable in Team &amp; Organisation settings.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => updateState((p) => ({ ...p, orgSettings: { ...p.orgSettings, devicesModuleEnabled: !p.orgSettings.devicesModuleEnabled } }))}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium dark:border-slate-700"
          >
            Sidebar Module: <b>{orgSettings.devicesModuleEnabled ? 'Enabled' : 'Hidden'}</b>
          </button>
          {canEdit && (
            <button type="button" onClick={() => { setGeneratedToken(null); setAddOpen(true); }} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700">
              <Plus className="h-3.5 w-3.5" /> Register device
            </button>
          )}
        </div>
      </div>

      {devices.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-slate-300 p-12 text-center dark:border-slate-700">
          <Smartphone className="mx-auto h-9 w-9 text-slate-400 opacity-50" />
          <h3 className="mt-3 text-sm font-bold">No devices paired yet</h3>
          <p className="mt-1 text-xs text-slate-500">Register a local runner or mobile agent to receive a pairing token.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {devices.map((d) => (
            <div key={d.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className={`flex h-10 w-10 items-center justify-center rounded-2xl ${d.status === 'Online' ? 'bg-emerald-500/15 text-emerald-500' : 'bg-slate-200 text-slate-500 dark:bg-slate-800'}`}>
                    <Smartphone className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold">{d.name}</h3>
                    <p className="text-[11px] text-slate-400">{d.platform} Agent</p>
                  </div>
                </div>
                <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${d.status === 'Online' ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : 'bg-slate-500/15 text-slate-500'}`}>
                  {d.status === 'Online' ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                  {d.status}
                </span>
              </div>

              <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-[11px] dark:border-slate-800 dark:bg-slate-950">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Pairing Token</span>
                  <span className="font-mono font-semibold">{d.pairingToken}</span>
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <span className="text-slate-400">Last Heartbeat</span>
                  <span>{d.lastHeartbeat}</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-1">
                {d.assignedScenarios.length === 0 ? (
                  <span className="text-[10px] text-slate-400">No assigned scenarios</span>
                ) : d.assignedScenarios.map((sc) => (
                  <span key={sc} className="rounded-md bg-indigo-500/10 px-2 py-0.5 text-[10px] font-medium text-indigo-600 dark:text-indigo-300">{sc}</span>
                ))}
              </div>

              <div className="flex items-center gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                <button type="button" onClick={() => pingDevice(d)} className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-slate-200 py-1.5 text-[11px] font-semibold hover:border-emerald-500 dark:border-slate-700">
                  <RefreshCw className="h-3 w-3" /> Ping
                </button>
                {canEdit && (
                  <>
                    <button type="button" onClick={() => regenerateToken(d)} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold hover:border-indigo-500 dark:border-slate-700" title="Rotate pairing token">
                      <KeyRound className="h-3 w-3" /> Token
                    </button>
                    <button type="button" onClick={() => setDeleteTarget(d)} className="rounded-xl border border-slate-200 p-1.5 text-rose-500 hover:bg-rose-50 dark:border-slate-700">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {addOpen && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex justify-between">
              <h3 className="text-sm font-bold">Register Device / Agent</h3>
              <button type="button" onClick={() => setAddOpen(false)}><X className="h-4 w-4 text-slate-400" /></button>
            </div>
            {generatedToken ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">Copy this one-time pairing token into your agent runner:</p>
                <div className="flex gap-2">
                  <input readOnly value={generatedToken} className="flex-1 rounded-xl border border-emerald-500/40 bg-emerald-500/5 px-3 py-2 font-mono text-xs dark:bg-slate-950" />
                  <button type="button" onClick={() => { navigator.clipboard.writeText(generatedToken); pushToast('success', 'Token Copied'); }} className="rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white"><Copy className="h-3.5 w-3.5" /></button>
                </div>
                <button type="button" onClick={() => setAddOpen(false)} className="w-full rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white">Done</button>
              </div>
            ) : (
              <form onSubmit={addDevice} className="space-y-3">
                <input autoFocus value={devName} onChange={(e) => setDevName(e.target.value)} placeholder="Device name (e.g., Android MacroDroid Node) *" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
                <CustomSelect compact value={platform} onChange={(v) => setPlatform(v as DeviceAgentRecord['platform'])} options={['Android', 'Windows', 'Linux', 'macOS']} />
                <input value={scenarioLabel} onChange={(e) => setScenarioLabel(e.target.value)} placeholder="Assigned scenario label (optional)" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setAddOpen(false)} className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button>
                  <button type="submit" className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white">Generate Pairing Token</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {deleteTarget && (
        <ConfirmModal title="Remove Device?" message={`Unpair "${deleteTarget.name}"?`} confirmLabel="Remove" onConfirm={() => { updateState((p) => ({ ...p, devices: p.devices.filter((x) => x.id !== deleteTarget.id) })); setDeleteTarget(null); pushToast('info', 'Device Removed'); }} onCancel={() => setDeleteTarget(null)} />
      )}
    </div>
  );
}
