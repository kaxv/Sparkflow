import { fsGetDoc, fsSetDoc, fsUpdateDoc } from './firestore-rest';
import type { ModuleDefinition, SystemSettings } from '../types';

export const DEFAULT_SETTINGS: SystemSettings = {
  site_name: 'Sparkflow',
  allow_public_signups: true,
  max_file_size_mb: 100,
  default_workflow_limit: null,
  seeded_modules_v1: true,
};

const CORE_MODULES: Omit<ModuleDefinition, 'id'>[] = [
  {
    slug: 'webhook_trigger',
    name: 'Webhook Trigger',
    description: 'Generates a unique POST endpoint URL to receive JSON payloads and trigger your workflow.',
    category: 'trigger',
    icon: 'Webhook',
    color: '#8b5cf6',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      {
        key: 'webhook_name',
        label: 'Webhook Name',
        type: 'text',
        required: true,
        placeholder: 'e.g., Daily Video Automation',
      },
    ],
    is_active: true,
    is_system: true,
    sort_order: 1,
  },
  {
    slug: 'http_downloader',
    name: 'HTTP File Downloader',
    description:
      'Streams the incoming media URL directly via Cloudflare Workers Web Streams (chunked for large files, zero /tmp writes).',
    category: 'downloader',
    icon: 'Download',
    color: '#0ea5e9',
    endpoint_template: null,
    http_method: 'GET',
    config_schema: [
      {
        key: 'url_field',
        label: 'Video/File URL Field (from Webhook JSON)',
        type: 'variable_mapper',
        required: true,
        placeholder: 'video_url or data.file_url',
      },
      {
        key: 'content_type',
        label: 'Fallback MIME Type',
        type: 'select',
        required: false,
        options: ['video/mp4', 'video/quicktime', 'video/webm'],
      },
    ],
    is_active: true,
    is_system: true,
    sort_order: 2,
  },
  {
    slug: 'facebook_video_uploader',
    name: 'Facebook Pages Video Uploader',
    description:
      'Streams video to Facebook Pages via Graph API v21.0 (direct FormData <= 15 MB, resumable 4 MB chunks > 15 MB).',
    category: 'action',
    icon: 'Video',
    color: '#2563eb',
    endpoint_template: 'https://graph-video.facebook.com/v21.0/{page_id}/videos',
    http_method: 'POST',
    config_schema: [
      {
        key: 'page_id',
        label: 'Facebook Page ID',
        type: 'text',
        required: true,
        placeholder: '123456789012345',
      },
      {
        key: 'page_access_token',
        label: 'Page Access Token (AES-256-GCM Encrypted)',
        type: 'password_encrypted',
        required: true,
        placeholder: 'EAAG...',
      },
      {
        key: 'caption',
        label: 'Post Caption / Description',
        type: 'textarea',
        required: false,
        placeholder: '{{title}}\n\n{{description}}',
      },
    ],
    is_active: true,
    is_system: true,
    sort_order: 3,
  },
];

let isolateBootstrapped = false;

export async function ensureSeedData(): Promise<void> {
  if (isolateBootstrapped) return;
  const now = new Date().toISOString();

  const existing = await fsGetDoc<SystemSettings>('system_settings/global');
  if (!existing) {
    await fsSetDoc('system_settings/global', { ...DEFAULT_SETTINGS, updated_at: now });
    await Promise.all(
      CORE_MODULES.map((m) =>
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

  if (!existing.seeded_modules_v1) {
    await Promise.all(
      CORE_MODULES.map(async (m) => {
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
    await fsUpdateDoc('system_settings/global', { seeded_modules_v1: true, updated_at: now });
  }

  isolateBootstrapped = true;
}

export async function getSystemSettings(): Promise<SystemSettings> {
  await ensureSeedData();
  const doc = await fsGetDoc<SystemSettings>('system_settings/global');
  return doc ? { ...DEFAULT_SETTINGS, ...doc } : DEFAULT_SETTINGS;
}
