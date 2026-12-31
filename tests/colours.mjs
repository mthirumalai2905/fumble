// Fails if any interface colour is not yellow, white, or a neutral black/grey. Skin and hair in portraits are exempt.
import fs from 'node:fs'; import path from 'node:path';
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : /\.(css|tsx?|svg)$/.test(e.name) ? [path.join(d, e.name)] : []);
let bad = 0;
for (const f of ['app', 'components', 'public'].flatMap(walk)) fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
  if (/^const SKIN/.test(line)) return;
  const l = line.replace(/tone: '#\w+'/, '').replace(/(fill|stroke)="#(8a4a33|5e2f20)"/g, ''); // hair, lips
  for (const [hex] of l.matchAll(/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi)) {
    let h = hex.slice(1); if (h.length < 6) h = [...h].map(x => x + x).join('');
    const [r, g, b] = [0, 2, 4].map(k => parseInt(h.slice(k, k + 2), 16)), max = Math.max(r, g, b), min = Math.min(r, g, b);
    const neutral = max - min < 8, yellow = r === max && b === min && r > 240 && (g - b) / (r - b) > 0.7;
    if (!neutral && !yellow) { bad++; console.log(`${f}:${i + 1} ${hex}`); }
  }
});
console.log(bad ? `${bad} colours outside yellow and white` : 'only yellow, white and neutrals'); process.exit(bad ? 1 : 0);
