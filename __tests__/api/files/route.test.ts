import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('next/headers', () => ({ cookies: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ verifySession: vi.fn() }));
vi.mock('@/lib/storage/uploaded-files', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/storage/uploaded-files')>()),
  getStoredFileDownloadUrl: vi.fn(async () => 'https://r2.example.com/signed'),
}));

import { GET } from '@/app/api/files/[...key]/route';
import { verifySession } from '@/lib/auth/session';
import { getStoredFileDownloadUrl } from '@/lib/storage/uploaded-files';
import { cookies } from 'next/headers';

const get = (key: string[]) => GET(new NextRequest('http://localhost/api/files/x'), { params: Promise.resolve({ key }) });

describe('GET /api/files/[...key]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(cookies).mockResolvedValue({ get: () => ({ value: 'token' }) } as any);
    vi.mocked(verifySession).mockResolvedValue({ customerId: 'customer-1', email: 'a@example.com' });
  });

  it('redirects the owner to a short-lived link', async () => {
    const response = await get(['customer-1', '1-a.png']);
    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('https://r2.example.com/signed');
  });

  it('hides files of other customers and requires a session', async () => {
    expect((await get(['customer-2', '1-a.png'])).status).toBe(404);
    expect((await get(['logs', 'customer-2', 'd', 'c.md'])).status).toBe(404);
    vi.mocked(verifySession).mockResolvedValue(null);
    expect((await get(['customer-1', '1-a.png'])).status).toBe(401);
    expect(getStoredFileDownloadUrl).not.toHaveBeenCalled();
  });
});
