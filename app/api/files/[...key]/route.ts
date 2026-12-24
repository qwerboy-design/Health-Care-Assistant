import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifySession } from '@/lib/auth/session';
import { errorResponse, Errors, getSafeErrorDetails } from '@/lib/errors';
import { getStoredFileDownloadUrl, isStoredFileKeyForCustomer } from '@/lib/storage/uploaded-files';

export const dynamic = 'force-dynamic';

/**
 * Stored file URLs look like https://<app domain>/<customerId>/<file>; next.config.js rewrites
 * them here. The bucket stays private and only the owner gets a short-lived link.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ key: string[] }> }) {
  const sessionToken = (await cookies()).get('session')?.value;
  const session = sessionToken ? await verifySession(sessionToken) : null;
  if (!session) return errorResponse(Errors.UNAUTHORIZED.message, 401);

  const key = (await params).key.join('/');
  if (!isStoredFileKeyForCustomer(key, session.customerId)) return errorResponse('找不到檔案', 404);

  try {
    const response = NextResponse.redirect(await getStoredFileDownloadUrl(key), 302);
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
  } catch (error) {
    console.error('Failed to create file link', getSafeErrorDetails(error));
    return errorResponse(Errors.INTERNAL_ERROR.message, 500);
  }
}
