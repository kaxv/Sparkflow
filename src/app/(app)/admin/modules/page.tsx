import { requireAdmin } from '@/lib/auth';
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { AdminModulesClient } from '@/components/AdminModulesClient';
import type { ModuleDefinition } from '@/lib/types';

export default async function AdminModulesPage() {
  await requireAdmin();
  await ensureSeedData();
  const modules = await fsQuery<ModuleDefinition>('module_definitions', {
    orderBy: [{ field: 'sort_order', direction: 'ASCENDING' }],
  });

  return <AdminModulesClient initialModules={modules} />;
}
