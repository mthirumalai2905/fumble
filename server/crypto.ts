import crypto from 'node:crypto';
import { masterKey } from './config.ts';

const keys = new Map<string, Buffer>();
const key = (p: string) => {
  let k = keys.get(p);
  if (!k) keys.set(p, k = Buffer.from(crypto.hkdfSync('sha256', masterKey(), '', p, 32)));
  return k;
};
export const id = () => crypto.randomBytes(12).toString('base64url');
export const token = () => crypto.randomBytes(32).toString('base64url');
export const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
export const mac = (purpose: string, s: string) => crypto.createHmac('sha256', key(purpose)).update(s).digest('hex');
export const same = (a: string, b: string) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function sealBuf(b: Buffer): Buffer {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key('data'), iv);
  const body = Buffer.concat([c.update(b), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]);
}
export function openBuf(b: Buffer): Buffer {
  const d = crypto.createDecipheriv('aes-256-gcm', key('data'), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]);
}
export const seal = (s: string) => sealBuf(Buffer.from(s)).toString('base64');
export const open = (s: string) => openBuf(Buffer.from(s, 'base64')).toString();
