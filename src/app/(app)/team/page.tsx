import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { fsGetDoc, fsQuery } from '@/lib/firebase/firestore-rest';
import {
  TeamClient,
  type OrgSettingsItem,
  type TeamMemberItem,
  type WorkspaceItem,
} from '@/components/TeamClient';

export const dynamic = 'force-dynamic';

export default async function TeamPage() {
  const session = await getSessionProfile().catch(() => null);
  if (!session) redirect('/login');

  const [members, workspaces, orgDoc] = await Promise.all([
    fsQuery<TeamMemberItem>('team_members', {
      where: [{ field: 'owner_id', op: 'EQUAL', value: session.userId }],
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 200,
    }).catch(() => [] as TeamMemberItem[]),
    fsQuery<WorkspaceItem>('workspaces', {
      where: [{ field: 'owner_id', op: 'EQUAL', value: session.userId }],
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 100,
    }).catch(() => [] as WorkspaceItem[]),
    fsGetDoc<OrgSettingsItem>(`org_settings/${session.userId}`).catch(() => null),
  ]);

  const initialOrgSettings: OrgSettingsItem = orgDoc ?? {
    owner_id: session.userId,
    org_name: session.profile.full_name ? `${session.profile.full_name}'s Org` : 'My Organisation',
    timezone: 'Asia/Kolkata',
    date_format: 'DD/MM/YYYY',
    data_residency: 'ap-south-1 (Mumbai, India)',
    currency: 'INR',
    retention_days: 30,
    enforce_2fa: false,
    sso_enabled: false,
    devices_module_enabled: true,
    updated_at: new Date().toISOString(),
  };

  return (
    <TeamClient
      userId={session.userId}
      ownerName={session.profile.full_name || session.profile.email}
      ownerEmail={session.profile.email}
      initialMembers={members}
      initialWorkspaces={workspaces}
      initialOrgSettings={initialOrgSettings}
    />
  );
}
