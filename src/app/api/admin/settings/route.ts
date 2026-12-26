import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function PATCH(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json();
  const { data, error } = await supabase
    .from('system_settings')
    .update({
      site_name: String(body.site_name || 'Sparkflow'),
      allow_public_signups: Boolean(body.allow_public_signups),
      max_file_size_mb: Math.max(5, Math.min(2000, Number(body.max_file_size_mb || 100))),
      default_workflow_limit:
        body.default_workflow_limit === '' || body.default_workflow_limit === null
          ? null
          : Math.max(1, Number(body.default_workflow_limit)),
      updated_at: new Date().toISOString(),
    })
    .eq('id', 1)
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
