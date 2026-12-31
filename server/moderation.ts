/** First-pass filters. They catch the obvious; reports and human review do the rest. */
const digits: Record<string, string> = { '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9', '௦': '0', '௧': '1', '௨': '2', '௩': '3', '௪': '4', '௫': '5', '௬': '6', '௭': '7', '௮': '8', '௯': '9' };
const norm = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[०-९௦-௯]/g, d => digits[d] ?? d);
const word = (list: string) => new RegExp(`(?<![\\p{L}\\p{M}])(?:${list})(?![\\p{L}\\p{M}])`, 'u');

const PHONE = /(?:\d[\s.\-_()]{0,3}){9,}\d/;
const UPI = /[a-z0-9._-]{2,}@(?:ok\w+|ybl|ibl|axl|paytm|upi|apl|\w*(?:bank|sbi|icici|hdfc|axis))\b/;
const LINK = /https?:\/\/|www\.|\b(?:t|wa)\.me\b|\b[\w.+-]+@[\w-]+\.[a-z]{2,}/;
const SOCIAL = word('whats\\s?app|watsapp|telegram|insta(?:gram)?|snap(?:chat)?|facebook|upi|g\\s?pay|google\\s?pay|phone\\s?pe|paytm|व्हाट्सएप|व्हाट्सऐप|टेलीग्राम|इंस्टा(?:ग्राम)?|यूपीआई|பேடிஎம்|வாட்ஸ்அப்|டெலிகிராம்|இன்ஸ்டா(?:கிராம்)?|யுபிஐ');
const SEXUAL = word('sex|sexy|sexting|nude|nudes|naked|porn|xxx|boobs?|blowjob|horny|chudai|chudi|chod(?:na|o|unga)?|nangi|nanga|lund|chut|randi|सेक्स|सेक्सी|नंगी|नंगा|चुदाई|चोदना|लंड|चूत|रंडी|செக்ஸ்|செக்ஸி|நிர்வாண(?:ம்|மாக)?|ஓக்க|புண்டை|சுன்னி|pundai|sunni\\s+umbu|okka(?:lam|num)');
const MINOR = /\b(?:i am|i'm|im|main|mai|my age is|meri (?:umar|umra|age)|naan|en vayasu)\s+(?:sirf |only |just )?(1[0-7])\b(?!\s*(?:min|hour|ghant|day|din|km|%|:|\.\d))/;

export type Verdict = { block?: 'sexual'; flag?: 'contact'; minor?: boolean };
export function check(text: string): Verdict {
  const s = norm(text);
  const v: Verdict = {};
  if (SEXUAL.test(s)) v.block = 'sexual';
  if (PHONE.test(s) || UPI.test(s) || LINK.test(s) || SOCIAL.test(s)) v.flag = 'contact';
  if (MINOR.test(s)) v.minor = true;
  return v;
}
/** Public text (alias, bio, intro) has no room for contact details at all. */
export const publicTextOk = (s: string) => { const v = check(s); return !v.block && !v.flag; };
