import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';
import type { Customer } from '@/types';

vi.mock('@/lib/auth/admin', () => ({ requireAdmin: vi.fn() }));
vi.mock('@/lib/supabase/customers', () => ({
  findCustomerById: vi.fn(),
  setInitialPassword: vi.fn(),
}));
vi.mock('@/lib/auth/password', () => ({ hashPassword: vi.fn() }));
vi.mock('@/lib/email/resend', () => ({ sendDefaultPasswordEmail: vi.fn() }));

import { POST } from '@/app/api/admin/approve/route';
import { requireAdmin } from '@/lib/auth/admin';
import { findCustomerById, setInitialPassword } from '@/lib/supabase/customers';
import { hashPassword } from '@/lib/auth/password';
import { sendDefaultPasswordEmail } from '@/lib/email/resend';

const buildCustomer = (overrides: Partial<Customer> = {}): Customer => ({
  id: 'customer-1',
  email: 'user@example.com',
  name: 'Test User',
  phone: '0912345678',
  auth_provider: 'password',
  password_hash: 'signup-hash',
  approval_status: 'pending',
  role: 'user',
  credits: 0,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  ...overrides,
});

const approve = () =>
  POST(
    new NextRequest('http://localhost/api/admin/approve', {
      method: 'POST',
      body: JSON.stringify({ id: 'customer-1' }),
    })
  );

describe('POST /api/admin/approve', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(requireAdmin).mockResolvedValue({ customerId: 'admin-1' });
    vi.mocked(hashPassword).mockImplementation(async (password) => `hashed:${password}`);
    vi.mocked(sendDefaultPasswordEmail).mockResolvedValue(undefined);
  });

  it('只填電話註冊時，不寄信並把臨時密碼交給管理員', async () => {
    vi.mocked(findCustomerById).mockResolvedValue(
      buildCustomer({ email: '0912345678@no-email.local' })
    );

    const data = await (await approve()).json();

    expect(sendDefaultPasswordEmail).not.toHaveBeenCalled();
    expect(data.data.emailSent).toBe(false);
    expect(data.data.temporaryPassword).toHaveLength(10);
    // 註冊時的密碼仍會被覆蓋，且回傳的就是實際生效的密碼
    expect(setInitialPassword).toHaveBeenCalledWith(
      'customer-1',
      `hashed:${data.data.temporaryPassword}`
    );
  });

  it('有 Email 時，密碼只寄給使用者，不回傳給管理員', async () => {
    vi.mocked(findCustomerById).mockResolvedValue(buildCustomer());

    const data = await (await approve()).json();

    const sent = vi.mocked(sendDefaultPasswordEmail).mock.calls[0][0];
    expect(sent.to).toBe('user@example.com');
    expect(setInitialPassword).toHaveBeenCalledWith('customer-1', `hashed:${sent.password}`);
    expect(data.data).toEqual({ customerId: 'customer-1', emailSent: true });
  });

  it('寄信失敗時，把臨時密碼交給管理員', async () => {
    vi.mocked(findCustomerById).mockResolvedValue(buildCustomer());
    vi.mocked(sendDefaultPasswordEmail).mockRejectedValue(new Error('send failed'));

    const response = await approve();
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.data.emailSent).toBe(false);
    expect(setInitialPassword).toHaveBeenCalledWith(
      'customer-1',
      `hashed:${data.data.temporaryPassword}`
    );
  });

  it('非管理員不能核准，也拿不到密碼', async () => {
    vi.mocked(requireAdmin).mockResolvedValue(
      NextResponse.json({ success: false }, { status: 403 })
    );

    const response = await approve();

    expect(response.status).toBe(403);
    expect(setInitialPassword).not.toHaveBeenCalled();
  });
});
