import { requireAdmin } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { AdminModulesClient } from '@/components/AdminModulesClient';
import type { ModuleDefinition } from '@/lib/types';

export default async function AdminModulesPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase
    .from('module_definitions')
    .select('*')
    .order('sort_order', { ascending: true });

  return <AdminModulesClient initialModules={(data ?? []) as ModuleDefinition[]} />;
}
