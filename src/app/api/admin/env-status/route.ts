import { getServiceAccount } from '@/lib/firebase/admin';
import { isAdminRequest } from '@/lib/firebase/verify-admin';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  if (!(await isAdminRequest(request))) return Response.json({ error: 'Forbidden' }, { status: 403 });
  return Response.json({
    FIREBASE_SERVICE_ACCOUNT_JSON: { loaded: getServiceAccount() !== null },
    NEXT_PUBLIC_FIREBASE_API_KEY: { loaded: Boolean(process.env.NEXT_PUBLIC_FIREBASE_API_KEY) },
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: { loaded: Boolean(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) },
  });
}
