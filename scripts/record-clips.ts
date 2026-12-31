/** Records the landing page loops from a running staging server. Use scripts/record-clips.sh, which starts a clean one. */
import { chromium, type Page } from 'playwright-core';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
import { tr, type Lang } from '../shared/i18n.ts';
const BASE = process.env.BASE!, lang = process.argv[2] as Lang, tmp = process.argv[3], run = promisify(execFile), W = 390, H = 812;
const t = (k: string) => tr(lang, k), now = () => Date.now() / 1000;
const TALK = {
  en: { chip: 'hinglish', who: 'Simran', hi: 'Hi! Kaise ho?', a: 'Bas, office khatam hua. Ab chai time!', b: 'Purane gaane chala diye. Kishore Kumar!' },
  hi: { chip: 'hi', who: 'Naina', hi: 'नमस्ते! कैसी हैं आप?', a: 'बस, ऑफ़िस ख़त्म हुआ। अब चाय का समय!', b: 'पुराने गाने चला दिए। किशोर कुमार!' },
  ta: { chip: 'ta', who: 'Janani', hi: 'வணக்கம்! எப்படி இருக்கீங்க?', a: 'இப்பதான் ஆபீஸ் முடிஞ்சது. காபி நேரம்!', b: 'இளையராஜா பாட்டு போட்டேன்.' },
}[lang];
const b = await chromium.launch({ channel: 'chrome', args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--force-color-profile=srgb'] });

/** A phone-sized page that keeps every painted frame with its time. */
async function phone(name: string) {
  const c = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, permissions: ['camera', 'microphone'] }); c.setDefaultTimeout(20000);
  await c.addInitScript(l => {
    localStorage.setItem('lang', l);
    addEventListener('DOMContentLoaded', () => { // hide the test strip (the grid says these are test profiles) and show taps
      const s = document.createElement('style'); s.textContent = '.bar{display:none!important}*{scrollbar-width:none!important;caret-color:transparent}#tap{position:fixed;margin:0;border:0;padding:0;width:46px;height:46px;border-radius:50%;background:#0000002e;box-shadow:0 0 0 2px #ffffffb0;pointer-events:none;overflow:hidden;inset:auto}'; document.head.append(s);
      const d = document.createElement('div'); d.id = 'tap'; d.popover = 'manual'; document.body.append(d); let h = 0;
      const at = (e: PointerEvent) => { d.style.left = e.clientX - 23 + 'px'; d.style.top = e.clientY - 23 + 'px'; };
      addEventListener('pointerdown', e => { clearTimeout(h); if (d.matches(':popover-open')) d.hidePopover(); d.showPopover(); at(e); }, true); addEventListener('pointermove', at, true); addEventListener('pointerup', () => { h = setTimeout(() => d.hidePopover(), 260) as any; }, true);
    });
  }, lang);
  const p = await c.newPage(), dir = path.join(tmp, name), frames: { f: string; at: number }[] = []; fs.mkdirSync(dir, { recursive: true });
  const cdp = await c.newCDPSession(p);
  cdp.on('Page.screencastFrame', e => { const f = path.join(dir, frames.length + '.jpg'); frames.push({ f, at: e.metadata.timestamp! }); fs.writeFileSync(f, Buffer.from(e.data, 'base64')); cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}); });
  const roll = () => cdp.send('Page.startScreencast', { format: 'jpeg', quality: 94, maxWidth: W * 2, maxHeight: H * 2 });
  return { p, frames, roll };
}
const cuts: Promise<void>[] = [];
function cut(name: string, frames: { f: string; at: number }[], from: number, to: number, poster = 0.6) {
  const i = Math.max(0, frames.findLastIndex(x => x.at <= from)), use = frames.slice(i).filter(x => x.at < to), list = path.join(tmp, name + '.txt');
  fs.writeFileSync(list, use.map((x, k) => `file '${x.f.replaceAll('\\', '/')}'\nduration ${Math.max(0.001, (use[k + 1]?.at ?? to) - Math.max(x.at, from)).toFixed(4)}`).join('\n') + `\nfile '${use.at(-1)!.f.replaceAll('\\', '/')}'\n`);
  const out = `public/clips/${name}-${lang}`, len = to - from;
  cuts.push((async () => {
    await run('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-t', len.toFixed(2), '-vf', 'fps=30,scale=600:1250:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', '-an', out + '.mp4']);
    await run('ffmpeg', ['-y', '-v', 'error', '-ss', (len * poster).toFixed(2), '-i', out + '.mp4', '-frames:v', '1', '-quality', '82', out + '.webp']);
    if (use.length / len < 3) throw new Error(`${name}-${lang}: only ${use.length} frames, the computer was too busy. Record one language at a time.`);
    console.log(`${name}-${lang}: ${len.toFixed(1)}s, ${use.length} frames, ${Math.round(fs.statSync(out + '.mp4').size / 1024)} KB`);
  })());
}
const login = async (p: Page, as: string) => { await p.goto(BASE + '/start'); await p.getByRole('button', { name: as }).click(); };
const rest = (p: Page, ms: number) => p.waitForTimeout(ms);
const card = (p: Page) => p.locator('.top-card').getAttribute('aria-label');

const m = await phone('man'), h = await phone('host');
await Promise.all([login(m.p, 'As a man'), login(h.p, 'As a host')]);
await h.p.waitForSelector('.switch'); await m.p.waitForSelector('.top-card'); await rest(m.p, 1200); await m.roll(); for (const end = now() + 5; !m.frames.length && now() < end;) await rest(m.p, 50);
// 1. ask: filter, swipe to her, send a request
let from = now(); await rest(m.p, 700);
await m.p.locator('.filters .chip', { hasText: new RegExp(`^${t('l_' + TALK.chip)}$`) }).click(); await rest(m.p, 1000);
for (let i = 0; i < 24 && (i === 0 || await card(m.p) !== TALK.who); i++) {
  if (await card(m.p) === TALK.who) break;
  await m.p.mouse.move(270, 330); await m.p.mouse.down(); for (let k = 1; k <= 14; k++) { await m.p.mouse.move(270 - k * 13, 330 + k); await rest(m.p, 14); } await m.p.mouse.up(); await rest(m.p, 900);
}
await m.p.locator('.acts .btn.main').click(); await m.p.waitForSelector('.sheet[open]'); await rest(m.p, 900);
await m.p.locator('.sheet input:not([type=range]), .sheet textarea').first().pressSequentially(TALK.hi, { delay: 45 }); await rest(m.p, 600);
await m.p.locator('.sheet .btn.main').click(); const sent = now(); await rest(m.p, 1700); cut('ask', m.frames, from, now(), 0.25);
// 2. yes
await m.p.waitForSelector('.said'); const yes = now(); await m.p.waitForSelector('.said', { state: 'detached' }); await m.p.waitForSelector('.m:not(.mine):not(.typing)'); await rest(m.p, 900);
cut('yes', m.frames, Math.max(sent + 0.8, yes - 1.3), now(), 0.45);
// 3. chat
from = now();
for (const [i, x] of [TALK.a, TALK.b].entries()) { const n = await m.p.locator('.m:not(.mine)').count(); await m.p.locator('.comp textarea').pressSequentially(x, { delay: 38 }); await rest(m.p, 250); await m.p.locator('.comp .btn').last().click(); await m.p.waitForFunction(k => document.querySelectorAll('.m:not(.mine)').length > k, n); await rest(m.p, i ? 700 : 900); }
await m.p.locator('.tools .btn').first().click(); await rest(m.p, 800); await m.p.locator('.sheet[open] .btn.main').click(); await m.p.waitForSelector('.note.rose'); await rest(m.p, 1600); cut('chat', m.frames, from, now(), 0.95);
await m.p.locator('.chead .btn.soft').click(); await m.p.locator('.sheet[open] .btn.danger').click(); await m.p.waitForSelector('.receipt');
// 4. her side: switch on, a voice request arrives with the pay shown, accept
if (await h.p.locator('.switch').getAttribute('aria-checked') === 'true') { await h.p.locator('.switch').click(); await h.p.waitForSelector('.switch[aria-checked=false]'); }
await h.roll(); await rest(h.p, 300); from = now(); await rest(h.p, 800); await h.p.locator('.switch').click(); await h.p.waitForSelector('.switch[aria-checked=true]'); await rest(h.p, 300);
await m.p.goto(BASE + '/find'); await m.p.waitForSelector('.top-card'); for (let i = 0; i < 40 && await card(m.p) !== 'Anjali'; i++) { const was = await card(m.p); await m.p.getByRole('button', { name: t('skip') }).click(); await m.p.waitForFunction(x => document.querySelector('.top-card')?.getAttribute('aria-label') !== x, was); }
await m.p.locator('.acts .btn.main').click(); await m.p.locator('.sheet .pick, .sheet button', { hasText: t('k_voice') }).first().click(); await m.p.locator('.sheet input:not([type=range]), .sheet textarea').first().fill(TALK.hi); await m.p.locator('.sheet .btn.main').click();
await h.p.waitForSelector('.req'); await rest(h.p, 2200); await h.p.locator('.req .btn.main').click(); await h.p.waitForURL(/chat/); await rest(h.p, 1300); cut('host', h.frames, from, now(), 0.75);
// 5. voice
await m.p.waitForSelector('.said', { state: 'detached' }); await m.p.locator('.voice .btn.main').waitFor(); await rest(m.p, 300); from = now(); await rest(m.p, 700);
await m.p.locator('.voice .btn.main').click(); await h.p.locator('.voice .btn.main').click(); await m.p.locator(`text=${t('vOn')}`).waitFor(); await rest(m.p, 4200); cut('voice', m.frames, from, now(), 0.9);
await Promise.all(cuts); await b.close();
