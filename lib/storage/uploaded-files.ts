import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { redactFreeText } from '@/lib/privacy/redaction';
import { isUploadKeyForCustomer } from '@/lib/storage/upload-security';

// The Claude API accepts at most 10 MB of base64 per image, which is about 7.5 MB of file.
export const CHAT_ATTACHMENT_MAX_BYTES = 7 * 1024 * 1024;
export const CHAT_ATTACHMENT_MAX_TEXT_CHARS = 24_000;

const IMAGE_TYPES = ['image/jpeg', 'image/png'];
const LOG_PREFIX = 'logs/';

export type ChatAttachment =
  | { kind: 'image'; mediaType: string; data: string }
  | { kind: 'text'; text: string };

/** The message is safe to show to the user. */
export class ChatAttachmentError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = 'ChatAttachmentError';
  }
}

/** Uploads live under `<customerId>/`, saved conversation logs under `logs/<customerId>/`. */
export function isStoredFileKeyForCustomer(key: string, customerId: string): boolean {
  return isUploadKeyForCustomer(key.startsWith(LOG_PREFIX) ? key.slice(LOG_PREFIX.length) : key, customerId);
}

/** Only the path is used, so a caller cannot point the server at another host. */
export function getUploadKeyFromUrl(fileUrl: string, customerId: string): string | null {
  try {
    const key = decodeURIComponent(new URL(fileUrl).pathname.slice(1));
    return isUploadKeyForCustomer(key, customerId) ? key : null;
  } catch {
    return null;
  }
}

function getStorage(): { client: S3Client; bucket: string } {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME } = process.env;
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET_NAME) {
    throw new Error('R2 configuration is incomplete');
  }

  return {
    bucket: R2_BUCKET_NAME,
    client: new S3Client({
      region: 'auto',
      endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
    }),
  };
}

export async function getStoredFileDownloadUrl(key: string): Promise<string> {
  const { client, bucket } = getStorage();
  const fileName = key.split('/').pop();
  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ResponseContentDisposition: `${key.startsWith(LOG_PREFIX) ? 'attachment' : 'inline'}; filename="${fileName}"`,
    }),
    { expiresIn: 60 }
  );
}

function decodeText(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    // Text exported by older Taiwanese hospital systems is usually Big5.
    return new TextDecoder('big5').decode(bytes);
  }
}

/** Reads a customer's own upload from private storage so the model receives its real content. */
export async function loadChatAttachment(fileUrl: string, customerId: string): Promise<ChatAttachment> {
  const key = getUploadKeyFromUrl(fileUrl, customerId);
  if (!key) throw new ChatAttachmentError('找不到附件，請重新上傳', 403);

  const { client, bucket } = getStorage();
  let object;
  try {
    object = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  } catch {
    throw new ChatAttachmentError('附件讀取失敗，請重新上傳', 503);
  }

  const contentType = (object.ContentType || '').split(';')[0].trim().toLowerCase();
  const isImage = IMAGE_TYPES.includes(contentType);
  if (!isImage && contentType !== 'text/plain') {
    throw new ChatAttachmentError('目前無法讀取 PDF 或 Word 檔案，請改用 JPEG／PNG 圖片，或直接貼上文字', 415);
  }
  if ((object.ContentLength ?? 0) > CHAT_ATTACHMENT_MAX_BYTES) {
    throw new ChatAttachmentError('附件太大，請縮小到 7MB 以內', 413);
  }

  const bytes = await object.Body?.transformToByteArray();
  if (!bytes?.length) throw new ChatAttachmentError('附件是空的，請重新上傳', 400);

  if (isImage) {
    return { kind: 'image', mediaType: contentType, data: Buffer.from(bytes).toString('base64') };
  }

  const text = redactFreeText(decodeText(bytes)).content;
  return {
    kind: 'text',
    text:
      text.length > CHAT_ATTACHMENT_MAX_TEXT_CHARS
        ? `${text.slice(0, CHAT_ATTACHMENT_MAX_TEXT_CHARS)}\n\n[TRUNCATED_ATTACHMENT_TEXT]`
        : text,
  };
}
