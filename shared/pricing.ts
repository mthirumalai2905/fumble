/** Single source of truth for prices. One token = ₹1, GST included. */
export type Kind = 'standard' | 'priority' | 'voice';
export const PRODUCTS: Record<Kind, { tokens: number; minutes: number; mode: 'text' | 'voice' }> = {
  standard: { tokens: 50, minutes: 15, mode: 'text' },
  priority: { tokens: 75, minutes: 15, mode: 'text' },
  voice: { tokens: 500, minutes: 30, mode: 'voice' },
};
export const ROSE = 10;
export const PACKS = [150, 300, 500, 1000];
export const GST = 0.18;
export const HOST_SHARE = 0.5;
export const DEFAULT_LIMIT = 1000;
export const MAX_LIMIT = 5000;

/** Host pay in whole rupees: 50% of what is left after GST. */
export const hostPay = (tokens: number) => Math.round((tokens / (1 + GST)) * HOST_SHARE);

/** Splits a charge into paise. The three parts always add up to the full price. */
export function split(tokens: number) {
  const gross = tokens * 100;
  const gst = gross - Math.round(gross / (1 + GST));
  const host = hostPay(tokens) * 100;
  return { gross, gst, host, platform: gross - gst - host };
}

export const TAGS = ['bold', 'shy', 'gamer', 'anime', 'music', 'films', 'cricket', 'books', 'food', 'travel', 'comedy', 'advice'] as const;
export const LANGS = ['hi', 'ta', 'hinglish'] as const;
export const STYLES = ['light', 'deep', 'fun', 'listen'] as const;
export const REPORTS = {
  minor: { sev: 1, hours: 1, freeze: true },
  coercion: { sev: 1, hours: 1, freeze: true },
  intimate_image: { sev: 2, hours: 2, freeze: false },
  harassment: { sev: 3, hours: 12, freeze: false },
  offapp: { sev: 3, hours: 12, freeze: false },
  refund: { sev: 4, hours: 24, freeze: false },
} as const;
export type ReportCat = keyof typeof REPORTS;
