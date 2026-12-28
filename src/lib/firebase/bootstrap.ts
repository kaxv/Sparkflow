import { fsGetDoc, fsSetDoc, fsUpdateDoc } from './firestore-rest';
import { CORE_MODULE_CATALOG } from '../module-catalog';
import type { SystemSettings } from '../types';

export const DEFAULT_SETTINGS: SystemSettings = {
  site_name: 'Sparkflow',
  allow_public_signups: true,
  max_file_size_mb: 100,
  default_workflow_limit: null,
  email_provider: 'none',
  email_api_key: '',
  email_from: '',
  seeded_modules_v1: true,
  seeded_modules_v3: true,
};

let isolateBootstrapped = false;

export async function ensureSeedData(): Promise<void> {
  if (isolateBootstrapped) return;
  const now = new Date().toISOString();

  const existing = await fsGetDoc<SystemSettings>('system_settings/global');
  if (!existing) {
    await fsSetDoc('system_settings/global', { ...DEFAULT_SETTINGS, updated_at: now });
    await Promise.all(
      CORE_MODULE_CATALOG.map((m) =>
        fsSetDoc(`module_definitions/${m.slug}`, {
          ...m,
          created_at: now,
          updated_at: now,
        })
      )
    );
    isolateBootstrapped = true;
    return;
  }

  if (!existing.seeded_modules_v3) {
    await Promise.all(
      CORE_MODULE_CATALOG.map(async (m) => {
        const mod = await fsGetDoc(`module_definitions/${m.slug}`);
        if (!mod) {
          await fsSetDoc(`module_definitions/${m.slug}`, {
            ...m,
            created_at: now,
            updated_at: now,
          });
        }
      })
    );
    await fsUpdateDoc('system_settings/global', {
      seeded_modules_v1: true,
      seeded_modules_v3: true,
      updated_at: now,
    });
  }

  isolateBootstrapped = true;
}

export async function getSystemSettings(): Promise<SystemSettings> {
  await ensureSeedData();
  const doc = await fsGetDoc<SystemSettings>('system_settings/global');
  return doc ? { ...DEFAULT_SETTINGS, ...doc } : DEFAULT_SETTINGS;
}
