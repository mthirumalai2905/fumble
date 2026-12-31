import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

try { process.loadEnvFile(path.resolve('.env')); } catch { /* .env is optional in staging */ }
const e = process.env;

export const config = {
  name: 'Fumble',
  /** staging = test accounts and play money. live = refuses to boot unless every real provider is set. */
  mode: (e.APP_MODE === 'live' ? 'live' : 'staging') as 'live' | 'staging',
  port: Number(e.PORT || 3100),
  origin: e.PUBLIC_ORIGIN || '',
  trustProxy: e.TRUST_PROXY === '1',
  dataDir: e.DATA_DIR || path.resolve('data'),
  databaseUrl: e.DATABASE_URL || '',
  adminPhones: (e.ADMIN_PHONES || '').split(',').map(s => s.trim()).filter(Boolean),
  turn: e.TURN_URL ? { urls: e.TURN_URL, username: e.TURN_USER || '', credential: e.TURN_PASS || '' } : null,
  grievance: { name: e.GRIEVANCE_NAME || '', email: e.GRIEVANCE_EMAIL || '', phone: e.GRIEVANCE_PHONE || '' },
  company: e.COMPANY_NAME || '',
};
export const live = config.mode === 'live';

let secret: Buffer | undefined;
export function masterKey(): Buffer {
  if (secret) return secret;
  if (e.MASTER_KEY) secret = Buffer.from(e.MASTER_KEY, 'hex');
  else if (live) throw new Error('MASTER_KEY is required in live mode');
  else {
    const f = path.join(config.dataDir, 'staging.key');
    fs.mkdirSync(config.dataDir, { recursive: true });
    if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
    secret = Buffer.from(fs.readFileSync(f, 'utf8').trim(), 'hex');
  }
  if (secret.length !== 32) throw new Error('MASTER_KEY must be 64 hex characters');
  return secret;
}

/** Everything that must be true before real people and real money touch the app. */
export function liveBlockers(providers: { payments: boolean; sms: boolean; kyc: boolean }): string[] {
  const out: string[] = [];
  if (!config.databaseUrl) out.push('DATABASE_URL (managed Postgres)');
  if (!e.MASTER_KEY) out.push('MASTER_KEY');
  if (!config.origin.startsWith('https://')) out.push('PUBLIC_ORIGIN (https)');
  if (!config.turn) out.push('TURN_URL (voice relay, so callers never see each other\'s IP address)');
  if (!config.adminPhones.length) out.push('ADMIN_PHONES');
  if (!config.grievance.name || !config.grievance.email) out.push('GRIEVANCE_NAME and GRIEVANCE_EMAIL');
  if (!config.company) out.push('COMPANY_NAME');
  if (!providers.payments) out.push('an approved payment gateway adapter in server/providers.ts');
  if (!providers.sms) out.push('an SMS adapter in server/providers.ts');
  if (!providers.kyc) out.push('a licensed KYC adapter in server/providers.ts');
  return out;
}
