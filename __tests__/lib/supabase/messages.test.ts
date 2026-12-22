import { describe, expect, it, vi } from 'vitest';

const query = vi.hoisted(() => ({ select: vi.fn(), eq: vi.fn(), order: vi.fn(), limit: vi.fn() }));
vi.mock('@/lib/supabase/client', () => ({ supabaseAdmin: { from: () => query } }));

import { getRecentMessagesByConversationId } from '@/lib/supabase/messages';

describe('getRecentMessagesByConversationId', () => {
  it('takes the newest messages and returns them oldest first', async () => {
    query.select.mockReturnThis();
    query.eq.mockReturnThis();
    query.order.mockReturnThis();
    query.limit.mockResolvedValue({ data: [{ id: '3' }, { id: '2' }], error: null });

    const messages = await getRecentMessagesByConversationId('conv-1', 2);

    expect(query.order).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(messages.map((message) => message.id)).toEqual(['2', '3']);
  });
});
