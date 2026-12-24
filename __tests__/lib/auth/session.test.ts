// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const query = {
    select: vi.fn(),
    delete: vi.fn(),
    eq: vi.fn(),
    gte: vi.fn(),
    single: vi.fn(),
  };
  return { query, from: vi.fn(() => query) };
});

vi.mock('@/lib/supabase/client', () => ({ supabaseAdmin: { from: mocks.from } }));

import { createJWT, deleteCustomerSessions, verifySession } from '@/lib/auth/session';

describe('session store', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('JWT_SECRET', 'test-secret-at-least-16-chars');
    vi.stubEnv('SUPABASE_URL', '');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
    mocks.query.select.mockReturnValue(mocks.query);
    mocks.query.delete.mockReturnValue(mocks.query);
    mocks.query.eq.mockReturnValue(mocks.query);
    mocks.query.gte.mockReturnValue(mocks.query);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('rejects a correctly signed token whose session was deleted', async () => {
    mocks.query.single.mockResolvedValue({ data: null, error: { code: 'PGRST116' } });
    const token = await createJWT({ customerId: 'customer-1', email: 'a@example.com' });

    await expect(verifySession(token)).resolves.toBeNull();
    expect(mocks.from).toHaveBeenCalledWith('sessions');
  });

  it('accepts a signed token with a stored session', async () => {
    mocks.query.single.mockResolvedValue({ data: { id: 'session-1' }, error: null });
    const token = await createJWT({ customerId: 'customer-1', email: 'a@example.com' });

    await expect(verifySession(token)).resolves.toMatchObject({ customerId: 'customer-1' });
  });

  it('deletes only the sessions of the given customer and surfaces failures', async () => {
    mocks.query.eq.mockResolvedValueOnce({ error: null });
    await deleteCustomerSessions('customer-1');
    expect(mocks.query.eq).toHaveBeenCalledWith('customer_id', 'customer-1');

    mocks.query.eq.mockResolvedValueOnce({ error: { message: 'db down' } });
    await expect(deleteCustomerSessions('customer-1')).rejects.toThrow('db down');
  });
});
