import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/components/providers/LocaleProvider', () => ({
  useLocale: () => ({ t: (key: string) => key, locale: 'zh-TW' }),
}));
vi.mock('@/components/chat/ChatInput', () => ({ ChatInput: () => null }));
vi.mock('@/components/chat/CreditsDisplay', () => ({ CreditsDisplay: () => null }));

import ChatPage from '@/app/(main)/chat/page';

describe('ChatPage', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
    window.history.replaceState(null, '', '/chat?conversationId=conv-1');
    const messages = [
      { id: '1', role: 'user', content: 'look', file_url: '/customer/1-a.png', file_name: 'a.png', created_at: '2026-12-22T00:00:00Z' },
    ];
    global.fetch = vi.fn(async (url: any) => ({
      ok: true,
      json: async () => (String(url).startsWith('/api/chat?') ? { success: true, data: { messages } } : { success: false }),
    })) as any;
  });

  it('keeps the attachment link when a saved conversation is opened again', async () => {
    render(<ChatPage />);
    const link = await screen.findByRole('link', { name: /a\.png/ });
    expect(link.getAttribute('href')).toBe('/customer/1-a.png');
  });
});
