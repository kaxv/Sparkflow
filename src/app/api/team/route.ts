import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import {
  fsCreateDoc,
  fsDeleteDoc,
  fsGetDoc,
  fsQuery,
  fsSetDoc,
  fsUpdateDoc,
} from '@/lib/firebase/firestore-rest';

export const dynamic = 'force-dynamic';

export type WorkspaceRole = 'owner' | 'admin' | 'member' | 'viewer';

export interface TeamMemberRow {
  id: string;
  owner_id: string;
  name: string;
  email: string;
  role: WorkspaceRole;
  status: 'Active' | 'Invited';
  last_active_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceRow {
  id: string;
  owner_id: string;
  name: string;
  type: 'Personal' | 'Team';
  created_at: string;
  updated_at: string;
}

export interface OrgSettingsDoc {
  id?: string;
  owner_id: string;
  org_name: string;
  timezone: string;
  date_format: string;
  data_residency: string;
  currency: 'INR' | 'USD';
  retention_days: number;
  enforce_2fa: boolean;
  sso_enabled: boolean;
  devices_module_enabled: boolean;
  updated_at: string;
}

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const [members, workspaces, orgSettings] = await Promise.all([
    fsQuery<TeamMemberRow>('team_members', {
      where: [{ field: 'owner_id', op: 'EQUAL', value: user.userId }],
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 200,
    }).catch(() => [] as TeamMemberRow[]),
    fsQuery<WorkspaceRow>('workspaces', {
      where: [{ field: 'owner_id', op: 'EQUAL', value: user.userId }],
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 100,
    }).catch(() => [] as WorkspaceRow[]),
    fsGetDoc<OrgSettingsDoc>(`org_settings/${user.userId}`).catch(() => null),
  ]);

  return NextResponse.json({
    members,
    workspaces,
    orgSettings: orgSettings ?? {
      owner_id: user.userId,
      org_name: user.profile.full_name ? `${user.profile.full_name}'s Org` : 'My Organisation',
      timezone: 'Asia/Kolkata',
      date_format: 'DD/MM/YYYY',
      data_residency: 'ap-south-1 (Mumbai, India)',
      currency: 'INR',
      retention_days: 30,
      enforce_2fa: false,
      sso_enabled: false,
      devices_module_enabled: true,
      updated_at: new Date().toISOString(),
    },
  });
}

export async function POST(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    kind?: 'member' | 'workspace';
    email?: string;
    name?: string;
    role?: WorkspaceRole;
    type?: 'Personal' | 'Team';
  };

  const now = new Date().toISOString();

  if (body.kind === 'workspace') {
    const wsName = String(body.name || '').trim();
    if (!wsName) return NextResponse.json({ error: 'Workspace name is required.' }, { status: 400 });
    const created = await fsCreateDoc<WorkspaceRow>('workspaces', {
      owner_id: user.userId,
      name: wsName.slice(0, 100),
      type: body.type === 'Personal' ? 'Personal' : 'Team',
      created_at: now,
      updated_at: now,
    });
    return NextResponse.json(created, { status: 201 });
  }

  // Invite team member
  const email = String(body.email || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return NextResponse.json({ error: 'Valid email address is required.' }, { status: 400 });
  }
  const role: WorkspaceRole =
    body.role === 'admin' || body.role === 'viewer' ? body.role : 'member';

  const created = await fsCreateDoc<TeamMemberRow>('team_members', {
    owner_id: user.userId,
    name: String(body.name || email.split('@')[0]).trim().slice(0, 100),
    email,
    role,
    status: 'Invited',
    last_active_at: null,
    created_at: now,
    updated_at: now,
  });

  return NextResponse.json(created, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    kind?: 'member' | 'org_settings';
    id?: string;
    role?: WorkspaceRole;
    orgSettings?: Partial<OrgSettingsDoc>;
  };

  const now = new Date().toISOString();

  if (body.kind === 'org_settings' && body.orgSettings) {
    const s = body.orgSettings;
    const saved = await fsSetDoc<OrgSettingsDoc>(`org_settings/${user.userId}`, {
      owner_id: user.userId,
      org_name: String(s.org_name || 'My Organisation').trim().slice(0, 120),
      timezone: String(s.timezone || 'Asia/Kolkata'),
      date_format: String(s.date_format || 'DD/MM/YYYY'),
      data_residency: String(s.data_residency || 'ap-south-1 (Mumbai, India)'),
      currency: s.currency === 'USD' ? 'USD' : 'INR',
      retention_days: Math.max(7, Math.min(365, Number(s.retention_days ?? 30))),
      enforce_2fa: Boolean(s.enforce_2fa),
      sso_enabled: Boolean(s.sso_enabled),
      devices_module_enabled: s.devices_module_enabled !== false,
      updated_at: now,
    });
    return NextResponse.json(saved);
  }

  // Update member role
  if (!body.id || !body.role) {
    return NextResponse.json({ error: 'Member id and role are required.' }, { status: 400 });
  }
  const existing = await fsGetDoc<TeamMemberRow>(`team_members/${body.id}`);
  if (!existing || existing.owner_id !== user.userId) {
    return NextResponse.json({ error: 'Member not found.' }, { status: 404 });
  }

  const validRoles: WorkspaceRole[] = ['admin', 'member', 'viewer'];
  const nextRole: WorkspaceRole = validRoles.includes(body.role) ? body.role : 'member';
  const updated = await fsUpdateDoc<TeamMemberRow>(`team_members/${body.id}`, {
    role: nextRole,
    updated_at: now,
  });
  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const kind = req.nextUrl.searchParams.get('kind') || 'member';
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

  const collection = kind === 'workspace' ? 'workspaces' : 'team_members';
  const existing = await fsGetDoc<{ owner_id: string }>(`${collection}/${id}`);
  if (!existing || existing.owner_id !== user.userId) {
    return NextResponse.json({ error: 'Record not found.' }, { status: 404 });
  }

  await fsDeleteDoc(`${collection}/${id}`);
  return NextResponse.json({ ok: true });
}
