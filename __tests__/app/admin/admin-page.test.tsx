import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { t } = vi.hoisted(() => ({ t: (key: string) => key }));

vi.mock('@/components/providers/LocaleProvider', () => ({
  useLocale: () => ({ t }),
}));

import AdminPage from '@/app/(admin)/admin/page';

const customer = {
  id: 'customer-1',
  name: 'Phone User',
  email: '0912345678@no-email.local',
  phone: '0912345678',
  auth_provider: 'password',
  approval_status: 'pending',
  role: 'user',
  credits: 0,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

function mockApi(approveData: Record<string, unknown>) {
  const fetchMock = vi.fn(async (url: string) => {
    const data = url.startsWith('/api/admin/approve')
      ? approveData
      : url.startsWith('/api/admin/customers')
        ? { customers: [customer] }
        : { settings: {} };
    return { json: async () => ({ success: true, data }) };
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const customerFetches = (fetchMock: ReturnType<typeof mockApi>) =>
  fetchMock.mock.calls.filter(([url]) => url.startsWith('/api/admin/customers')).length;

describe('AdminPage approve', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('無法寄信時，顯示登入帳號與臨時密碼', async () => {
    mockApi({ customerId: 'customer-1', emailSent: false, temporaryPassword: 'Temp123456' });
    render(<AdminPage />);

    fireEvent.click(await screen.findByText('admin.approve'));

    expect(await screen.findByText('Temp123456')).toBeInTheDocument();
    expect(screen.getByText('admin.approveSuccess')).toBeInTheDocument();
    expect(screen.getByText('admin.approvePasswordHint')).toBeInTheDocument();
    expect(screen.getByText('admin.loginAccount:').parentElement).toHaveTextContent(
      '0912345678@no-email.local'
    );
  });

  it('已寄信時，不顯示密碼視窗', async () => {
    const fetchMock = mockApi({ customerId: 'customer-1', emailSent: true });
    render(<AdminPage />);

    fireEvent.click(await screen.findByText('admin.approve'));

    await waitFor(() => expect(customerFetches(fetchMock)).toBe(2));
    expect(screen.queryByText('admin.approveSuccess')).not.toBeInTheDocument();
  });
});
