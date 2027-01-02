import 'server-only';

/** True only for a valid Firebase ID token whose user has the `admin: true` claim. */
export async function isAdminRequest(request: Request): Promise<boolean> {
  const idToken = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!idToken || !apiKey) return false;
  try {
    const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken }),
    });
    if (!res.ok) return false;
    const body = (await res.json()) as { users?: { disabled?: boolean; customAttributes?: string }[] };
    const user = body.users?.[0];
    if (!user || user.disabled) return false;
    return (JSON.parse(user.customAttributes ?? '{}') as { admin?: boolean }).admin === true;
  } catch {
    return false;
  }
}
