import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

async function checkAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (profile?.role !== 'admin') {
    return { error: NextResponse.json({ error: 'Forbidden: Admin only' }, { status: 403 }) };
  }
  return { supabase };
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await checkAdmin();
  if ('error' in ctx) return ctx.error;
  const { id } = await context.params;
  const body = await req.json();

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  const fields = ['name', 'description', 'category', 'icon', 'color', 'endpoint_template', 'http_method', 'config_schema', 'is_active', 'sort_order'];
  for (const key of fields) {
    if (key in body) updates[key] = body[key];
  }

  const { data, error } = await ctx.supabase
    .from('module_definitions')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ctx = await checkAdmin();
  if ('error' in ctx) return ctx.error;
  const { id } = await context.params;

  const { error } = await ctx.supabase.from('module_definitions').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
