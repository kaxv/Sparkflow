export function getByPath(obj: unknown, path: string): unknown {
  const cleaned = path.replace(/^\{\{\s*|\s*\}\}$/g, '').trim();
  if (!cleaned) return undefined;
  return cleaned.split('.').reduce<unknown>((acc, key) => {
    if (acc === null || acc === undefined) return undefined;
    if (Array.isArray(acc)) return acc[Number(key)];
    if (typeof acc === 'object') return (acc as Record<string, unknown>)[key];
    return undefined;
  }, obj);
}

export function interpolateTemplate(template: string, context: Record<string, unknown>): string {
  return template.replace(/\{\{\s*([^}]+)\s*\}\}/g, (_, expr: string) => {
    const val = getByPath(context, expr);
    if (val === undefined || val === null) return '';
    return typeof val === 'object' ? JSON.stringify(val) : String(val);
  });
}

export function flattenPayloadKeys(obj: unknown, prefix = ''): { path: string; preview: string }[] {
  const result: { path: string; preview: string }[] = [];
  if (!obj || typeof obj !== 'object') return result;

  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    const fullPath = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      result.push(...flattenPayloadKeys(value, fullPath));
    } else {
      const str = Array.isArray(value) ? JSON.stringify(value) : String(value ?? '');
      result.push({ path: fullPath, preview: str.length > 60 ? `${str.slice(0, 57)}...` : str });
    }
  }
  return result.slice(0, 40);
}
