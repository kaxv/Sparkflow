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
  return { supabase, userId: user.id };
}

export async function GET() {
  const ctx = await checkAdmin();
  if ('error' in ctx) return ctx.error;
  const { data, error } = await ctx.supabase
    .from('module_definitions')
    .select('*')
    .order('sort_order', { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data ?? []);
}

export async function POST(req: NextRequest) {
  const ctx = await checkAdmin();
  if ('error' in ctx) return ctx.error;

  const body = await req.json();
  const slug = String(body.slug || '')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_|_$/g, '');

  if (!slug || !body.name?.trim()) {
    return NextResponse.json({ error: 'Module name and valid slug are required.' }, { status: 400 });
  }

  const { data, error } = await ctx.supabase
    .from('module_definitions')
    .insert({
      slug,
      name: body.name.trim(),
      description: String(body.description || '').trim(),
      category: body.category || 'action',
      icon: body.icon || 'Blocks',
      color: body.color || '#6366f1',
      endpoint_template: body.endpoint_template?.trim() || null,
      http_method: body.http_method || 'POST',
      config_schema: Array.isArray(body.config_schema) ? body.config_schema : [],
      is_active: body.is_active ?? true,
      is_system: false,
      sort_order: Number(body.sort_order ?? 100),
      created_by: ctx.userId,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data, { status: 201 });
}
