import { randomUUID } from 'crypto';

const PLACEHOLDER_EMAIL_DOMAIN = 'no-email.local';

/**
 * 為未填 Email 的密碼註冊者產生站內登入帳號。此網域無法收信。
 */
export function buildPlaceholderEmail(phone?: string): string {
  const digits = phone?.replace(/\D/g, '') ?? '';
  if (digits) return `${digits}@${PLACEHOLDER_EMAIL_DOMAIN}`;
  const suffix = phone ? randomUUID().slice(0, 8) : randomUUID();
  return `user-${suffix}@${PLACEHOLDER_EMAIL_DOMAIN}`;
}

/**
 * 判斷 Email 是否能實際收信（排除空值與站內產生的登入帳號）。
 */
export function isDeliverableEmail(email?: string | null): email is string {
  return !!email && !email.trim().toLowerCase().endsWith(`@${PLACEHOLDER_EMAIL_DOMAIN}`);
}
