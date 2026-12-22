import { beforeEach, describe, expect, it, vi } from 'vitest';

const send = vi.hoisted(() => vi.fn());
vi.mock('@aws-sdk/client-s3', () => ({
  S3Client: class { send = send; },
  GetObjectCommand: class { constructor(public input: unknown) {} },
}));
vi.mock('@aws-sdk/s3-request-presigner', () => ({ getSignedUrl: vi.fn() }));

import {
  CHAT_ATTACHMENT_MAX_BYTES,
  getUploadKeyFromUrl,
  isStoredFileKeyForCustomer,
  loadChatAttachment,
} from '@/lib/storage/uploaded-files';

const url = 'https://hca.example.com/customer-1/170-scan.png';
const stored = (type: string, bytes: Uint8Array, size = bytes.length) =>
  send.mockResolvedValue({ ContentType: type, ContentLength: size, Body: { transformToByteArray: async () => bytes } });

describe('uploaded files', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const name of ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET_NAME']) vi.stubEnv(name, 'x');
  });

  it('only accepts keys owned by the customer', () => {
    expect(getUploadKeyFromUrl(url, 'customer-1')).toBe('customer-1/170-scan.png');
    expect(getUploadKeyFromUrl(url, 'customer-2')).toBeNull();
    expect(getUploadKeyFromUrl('https://x.test/customer-1/%2e%2e/customer-2/a.png', 'customer-1')).toBeNull();
    expect(getUploadKeyFromUrl('not a url', 'customer-1')).toBeNull();
    expect(isStoredFileKeyForCustomer('logs/customer-1/2026-12-22/c.md', 'customer-1')).toBe(true);
    expect(isStoredFileKeyForCustomer('logs/customer-2/2026-12-22/c.md', 'customer-1')).toBe(false);
  });

  it('never reads another customer file', async () => {
    await expect(loadChatAttachment(url, 'customer-2')).rejects.toMatchObject({ status: 403 });
    expect(send).not.toHaveBeenCalled();
  });

  it('returns image bytes as base64', async () => {
    stored('image/png', Uint8Array.from([1, 2, 3]));
    expect(await loadChatAttachment(url, 'customer-1')).toEqual({ kind: 'image', mediaType: 'image/png', data: 'AQID' });
  });

  it('redacts text files before they reach the model', async () => {
    stored('text/plain; charset=utf-8', new TextEncoder().encode('姓名: 王大明\n血壓 120/80'));
    const result = await loadChatAttachment(url, 'customer-1');
    expect(result).toEqual({ kind: 'text', text: '姓名: [REDACTED_NAME]\n血壓 120/80' });
  });

  it('decodes Big5 text', async () => {
    stored('text/plain', Uint8Array.from([0xa4, 0xa4, 0xa4, 0xe5]));
    expect(await loadChatAttachment(url, 'customer-1')).toEqual({ kind: 'text', text: '中文' });
  });

  it('rejects formats and sizes it cannot send', async () => {
    stored('application/pdf', Uint8Array.from([1]));
    await expect(loadChatAttachment(url, 'customer-1')).rejects.toMatchObject({ status: 415 });
    stored('image/png', Uint8Array.from([1]), CHAT_ATTACHMENT_MAX_BYTES + 1);
    await expect(loadChatAttachment(url, 'customer-1')).rejects.toMatchObject({ status: 413 });
  });
});
