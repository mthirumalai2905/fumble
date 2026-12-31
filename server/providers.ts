/**
 * Outside services. Staging uses the sandbox versions below.
 * To go live, add a real adapter with the same shape and return it when APP_MODE=live.
 * Nothing else in the app needs to change.
 */
import { live, liveBlockers } from './config.ts';
import { id, mac, same } from './crypto.ts';
import { db } from './db.ts';

export interface Payments {
  name: string;
  createOrder(o: { id: string; paise: number }): Promise<{ checkoutUrl: string }>;
  /** Must verify the signature and return null when it does not match. */
  parseWebhook(raw: string, headers: Record<string, any>): { ref: string; orderId: string; paise: number; ok: boolean } | null;
  refund(o: { ref: string; paise: number }): Promise<void>;
  /** What the gateway says it collected, for the daily match. */
  collected(day: string): Promise<{ ref: string; orderId: string; paise: number }[]>;
}
export interface Sms { sendOtp(phone: string, code: string): Promise<void> }
export interface Kyc {
  /** Returns only pass or fail, a reference, and whether the person is 18 or older. Never the ID number. */
  verifyId(userId: string): Promise<{ ok: boolean; adult: boolean; ref: string }>;
  /** Penny-drop: the account must be in the verified person's own name. */
  verifyBank(kycRef: string, account: string, ifsc: string): Promise<{ ok: boolean; ref: string }>;
}

const sandboxPayments: Payments = {
  name: 'sandbox',
  async createOrder(o) { return { checkoutUrl: `/pay/${o.id}` }; },
  parseWebhook(raw, h) {
    if (!same(String(h['x-signature'] ?? ''), mac('webhook', raw))) return null;
    return JSON.parse(raw);
  },
  async refund() {},
  async collected(day) {
    const r = await db.query(`select * from gateway_log where (created_at at time zone 'Asia/Kolkata')::date=$1::date`, [day]);
    return r.map(x => ({ ref: x.provider_ref, orderId: x.order_id, paise: x.paise }));
  },
};
/** Plays the part of the bank: records the payment, then produces the signed webhook. */
export async function sandboxBankPays(orderId: string, paise: number, ok: boolean) {
  const ref = 'sbx_' + id();
  if (ok) await db.query('insert into gateway_log(provider_ref,order_id,paise) values($1,$2,$3)', [ref, orderId, paise]);
  const raw = JSON.stringify({ ref, orderId, paise, ok });
  return { raw, headers: { 'x-signature': mac('webhook', raw) } };
}
const sandboxKyc: Kyc = {
  async verifyId() { return { ok: true, adult: true, ref: 'sbx_kyc_' + id() }; },
  async verifyBank() { return { ok: true, ref: 'sbx_bank_' + id() }; },
};

const real: { payments?: Payments; sms?: Sms; kyc?: Kyc } = {};

export const payments: Payments = real.payments ?? sandboxPayments;
export const kyc: Kyc = real.kyc ?? sandboxKyc;
export const sms: Sms | undefined = real.sms;

export function assertReady() {
  if (!live) return;
  const missing = liveBlockers({ payments: !!real.payments, sms: !!real.sms, kyc: !!real.kyc });
  if (missing.length) throw new Error('Live mode is blocked. Still needed:\n  - ' + missing.join('\n  - '));
}
