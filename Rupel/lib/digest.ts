import { createHmac, timingSafeEqual } from 'node:crypto';

// Signed one-click unsubscribe links: no login needed, and nobody can unsubscribe somebody else (the token is an HMAC of the user id).
const secret = () => process.env.DIGEST_SECRET || process.env.CRON_SECRET || '';

export const digestToken = (uid: string): string =>
  createHmac('sha256', secret()).update('digest:' + uid).digest('hex');

export const digestTokenOk = (uid: string, token: string): boolean => {
  if (!secret() || !uid || !token) return false;
  const a = Buffer.from(digestToken(uid));
  const b = Buffer.from(String(token));
  return a.length === b.length && timingSafeEqual(a, b);
};

export const unsubUrl = (uid: string): string =>
  `https://rupel.app/api/digest-unsub?u=${encodeURIComponent(uid)}&t=${digestToken(uid)}`;
