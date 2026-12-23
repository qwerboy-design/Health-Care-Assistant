import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MessageBubble } from '@/components/chat/MessageBubble';

vi.mock('@/components/providers/LocaleProvider', () => ({ useLocale: () => ({ t: (key: string) => key }) }));

describe('MessageBubble', () => {
  it('formats assistant markdown', () => {
    const { container } = render(
      <MessageBubble role="assistant" content={'**重點**\n\n- 甲\n- 乙\n\n| 項目 | 數值 |\n|---|---:|\n| 血糖 | 95 |'} />
    );
    expect(screen.getByText('重點').tagName).toBe('STRONG');
    expect(container.querySelectorAll('li')).toHaveLength(2);
    expect(container.querySelector('td')?.textContent).toBe('血糖');
    expect(container.textContent).not.toContain('**');
  });

  it('recognises bold text next to Chinese punctuation', () => {
    render(<MessageBubble role="assistant" content="**重點：**內容" />);
    expect(screen.getByText('重點：').tagName).toBe('STRONG');
  });

  it('keeps what the user typed as it is', () => {
    const { container } = render(<MessageBubble role="user" content="**not bold**" />);
    expect(container.textContent).toContain('**not bold**');
    expect(container.querySelector('strong')).toBeNull();
  });

  it('does not run HTML, unsafe links or remote images from an answer', () => {
    const { container } = render(
      <MessageBubble
        role="assistant"
        content={'<img src=x onerror=alert(1)>\n\n[link](javascript:alert(1))\n\n![chart](https://evil.test/a.png)'}
      />
    );
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('a')?.getAttribute('href')).toBeFalsy();
    expect(container.textContent).toContain('chart');
  });
});
