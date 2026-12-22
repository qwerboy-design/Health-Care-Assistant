import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CreditsDisplay } from '@/components/chat/CreditsDisplay';

const t = (key: string) => key;
vi.mock('@/components/providers/LocaleProvider', () => ({
  useLocale: () => ({ t }),
}));

describe('CreditsDisplay', () => {
  beforeEach(() => {
    global.fetch = vi.fn().mockResolvedValue({
      json: async () => ({ success: true, data: { credits: 154 } }),
    } as any);
  });

  it('shows the new balance when the parent receives it from a chat response', async () => {
    const { rerender } = render(<CreditsDisplay initialCredits={0} />);
    await screen.findByText('154');

    rerender(<CreditsDisplay initialCredits={144} />);

    expect(await screen.findByText('144')).toBeTruthy();
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });
});
