import { cache } from 'react';
import { fsBatchCommit, fsGetDoc, fsQuery, type FsBatchWrite } from './firestore-rest';
import { CORE_MODULE_CATALOG } from '../module-catalog';
import type { ModuleDefinition, SystemSettings } from '../types';

export const DEFAULT_SETTINGS: SystemSettings = {
  site_name: 'Sparkflow',
  site_tagline: 'Visual Workflow Automation Platform',
  favicon_url: '',
  logo_url: '',
  accent_color: 'indigo',
  default_theme: 'dark',
  support_email: '',
  footer_text: 'Powered by Sparkflow',
  maintenance_mode: false,
  allow_public_signups: true,
  max_registered_users: null,
  invite_code_required: false,
  invite_code: '',
  allowed_email_domains: '',
  max_file_size_mb: 100,
  default_workflow_limit: null,
  default_auto_pause_on_failure: true,
  email_provider: 'none',
  gmail_user: '',
  gmail_app_password: '',
  gmail_relay_url: '',
  email_api_key: '',
  email_from: '',
  seeded_modules_v1: true,
  seeded_modules_v3: true,
  seeded_modules_v4: true,
  seeded_modules_v5: true,
  seeded_modules_v6: true,
};

let isolateBootstrapped = false;
let inFlightSeed: Promise<SystemSettings | null> | null = null;

async function runSeedCheck(): Promise<SystemSettings | null> {
  const now = new Date().toISOString();
  const existing = await fsGetDoc<SystemSettings>('system_settings/global');

  if (!existing) {
    const freshSettings: SystemSettings = { ...DEFAULT_SETTINGS, updated_at: now };
    const writes: FsBatchWrite[] = [
      { type: 'set', path: 'system_settings/global', data: { ...freshSettings } },
      ...CORE_MODULE_CATALOG.map((m) => ({
        type: 'set' as const,
        path: `module_definitions/${m.slug}`,
        data: { ...m, created_at: now, updated_at: now },
      })),
    ];
    await fsBatchCommit(writes);
    isolateBootstrapped = true;
    return freshSettings;
  }

  if (!existing.seeded_modules_v6) {
    const existingModules = await fsQuery<ModuleDefinition>('module_definitions', { limit: 500 });
    const existingIds = new Set(existingModules.map((d) => d.id));
    const writes: FsBatchWrite[] = CORE_MODULE_CATALOG.map((m) =>
      existingIds.has(m.slug)
        ? {
            type: 'update' as const,
            path: `module_definitions/${m.slug}`,
            data: {
              app_key: m.app_key,
              app_name: m.app_name,
              app_color: m.app_color,
              app_icon: m.app_icon,
              category: m.category,
              updated_at: now,
            },
            mask: ['app_key', 'app_name', 'app_color', 'app_icon', 'category', 'updated_at'],
          }
        : {
            type: 'set' as const,
            path: `module_definitions/${m.slug}`,
            data: { ...m, created_at: now, updated_at: now },
          }
    );
    writes.push({
      type: 'update',
      path: 'system_settings/global',
      data: {
        seeded_modules_v1: true,
        seeded_modules_v3: true,
        seeded_modules_v4: true,
        seeded_modules_v5: true,
        seeded_modules_v6: true,
        updated_at: now,
      },
      mask: ['seeded_modules_v1', 'seeded_modules_v3', 'seeded_modules_v4', 'seeded_modules_v5', 'seeded_modules_v6', 'updated_at'],
    });
    await fsBatchCommit(writes);
    isolateBootstrapped = true;
    return { ...existing, seeded_modules_v1: true, seeded_modules_v3: true, seeded_modules_v4: true, seeded_modules_v5: true, seeded_modules_v6: true, updated_at: now };
  }

  isolateBootstrapped = true;
  return existing;
}

export async function ensureSeedData(): Promise<void> {
  if (isolateBootstrapped) return;
  if (!inFlightSeed) {
    inFlightSeed = runSeedCheck().finally(() => { inFlightSeed = null; });
  }
  await inFlightSeed;
}

export const getSystemSettings = cache(async (): Promise<SystemSettings> => {
  if (!isolateBootstrapped) {
    if (!inFlightSeed) {
      inFlightSeed = runSeedCheck().finally(() => { inFlightSeed = null; });
    }
    const seededDoc = await inFlightSeed;
    return seededDoc ? { ...DEFAULT_SETTINGS, ...seededDoc } : DEFAULT_SETTINGS;
  }
  const doc = await fsGetDoc<SystemSettings>('system_settings/global');
  return doc ? { ...DEFAULT_SETTINGS, ...doc } : DEFAULT_SETTINGS;
});
