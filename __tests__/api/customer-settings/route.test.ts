import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/auth/session', () => ({ verifySession: vi.fn() }));
vi.mock('@/lib/supabase/customer-settings', () => ({
  getCustomerSettings: vi.fn(),
  updateCustomerSettings: vi.fn(),
}));
vi.mock('next/headers', () => ({ cookies: vi.fn() }));

import { GET, POST } from '@/app/api/customer-settings/route';
import { verifySession } from '@/lib/auth/session';
import { getCustomerSettings, updateCustomerSettings } from '@/lib/supabase/customer-settings';
import { cookies } from 'next/headers';

const URL = 'http://localhost/api/customer-settings';
const settings = { customer_id: 'customer-1', show_screenshot: true };

function setCookie(value?: string) {
  vi.mocked(cookies).mockResolvedValue({
    get: () => (value ? { name: 'session', value } : undefined),
  } as unknown as Awaited<ReturnType<typeof cookies>>);
}

function postRequest() {
  return new NextRequest(URL, {
    method: 'POST',
    body: JSON.stringify({ settings: { show_screenshot: true } }),
  });
}

describe('/api/customer-settings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setCookie('session-token');
    vi.mocked(verifySession).mockResolvedValue({ customerId: 'customer-1', email: 'a@example.com' });
    vi.mocked(getCustomerSettings).mockResolvedValue(
      settings as unknown as Awaited<ReturnType<typeof getCustomerSettings>>
    );
  });

  it('reads settings for the customer in the session cookie', async () => {
    const response = await GET(new NextRequest(URL));

    expect(response.status).toBe(200);
    expect((await response.json()).data.settings).toEqual(settings);
    expect(verifySession).toHaveBeenCalledWith('session-token');
    expect(getCustomerSettings).toHaveBeenCalledWith('customer-1');
  });

  it('updates settings for the customer in the session cookie', async () => {
    const response = await POST(postRequest());

    expect(response.status).toBe(200);
    expect(updateCustomerSettings).toHaveBeenCalledWith('customer-1', { show_screenshot: true });
  });

  it('rejects a bearer token sent without a session cookie', async () => {
    setCookie();

    const response = await GET(
      new NextRequest(URL, { headers: { authorization: 'Bearer session-token' } })
    );

    expect(response.status).toBe(401);
    expect(getCustomerSettings).not.toHaveBeenCalled();
  });

  it('rejects reads and writes after the session is revoked', async () => {
    vi.mocked(verifySession).mockResolvedValue(null);

    expect((await GET(new NextRequest(URL))).status).toBe(401);
    expect((await POST(postRequest())).status).toBe(401);
    expect(updateCustomerSettings).not.toHaveBeenCalled();
  });
});
