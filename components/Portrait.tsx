import { memo } from 'react';

/** Illustrated portraits for hosts who have not added a photo. Clearly drawings, never meant to look like a real person. */
type Look = {
  bg: [string, string, string]; back?: 'sun' | 'window'; skin: number; tone: string; cloth: [string, string]; bindi?: boolean; nose?: boolean;
  hair: 'long' | 'braid' | 'bun' | 'bob' | 'curly' | 'pony' | 'waves' | 'fringe' | 'lob' | 'twin' | 'half' | 'side' | 'buns' | 'pixie';
  wear: 'saree' | 'kurta' | 'hoodie' | 'tee' | 'shirt' | 'stripes' | 'turtle' | 'dupatta' | 'jacket';
  extra: 'jasmine' | 'phones' | 'glasses' | 'specs' | 'jhumka' | 'hoops' | 'tikka' | 'band' | 'bloom' | 'none';
  face?: 1 | 2 | 3; eyes?: 'open' | 'glance' | 'happy'; mouth?: 'soft' | 'smile' | 'grin';
};
const SKIN = [['#d99a6c', '#c27f53'], ['#c4814f', '#a9683a'], ['#a9683f', '#8d512c'], ['#e3ad82', '#cd9066'], ['#8f5633', '#754324']];
const Y = '#ffc81e', P = '#fff3c4', W = '#ffffff', K = '#1a1a1a';
/** One each for the 24 test profiles, then the test login host. A real host without a photo gets one of these too. */
const LOOKS: Look[] = [
  { bg: ['#ffd44d', Y, P], skin: 0, hair: 'long', tone: '#241a15', wear: 'saree', cloth: [W, K], extra: 'jhumka', bindi: true },
  { bg: ['#fff8dc', '#ffe48a', W], skin: 2, hair: 'braid', tone: '#1b1512', wear: 'saree', cloth: [Y, W], extra: 'jasmine', bindi: true },
  { bg: ['#ffd44d', Y, P], skin: 3, hair: 'pony', tone: '#2b1e17', wear: 'hoodie', cloth: [K, Y], extra: 'phones' },
  { bg: ['#fff8dc', '#ffe48a', W], skin: 1, hair: 'bob', tone: '#1e1613', wear: 'tee', cloth: [Y, W], extra: 'none' },
  { bg: ['#ffd44d', Y, P], skin: 0, hair: 'curly', tone: '#251813', wear: 'tee', cloth: [W, K], extra: 'jhumka' },
  { bg: ['#fff8dc', '#ffe48a', W], skin: 4, hair: 'bun', tone: '#16100e', wear: 'kurta', cloth: [Y, K], extra: 'glasses', bindi: true },
  { bg: ['#ffd44d', Y, P], back: 'sun', skin: 3, hair: 'waves', tone: '#3a261b', wear: 'shirt', cloth: [W, K], extra: 'hoops', eyes: 'open', mouth: 'grin', face: 1 },
  { bg: [W, P, '#ffe48a'], skin: 2, hair: 'twin', tone: '#17110f', wear: 'dupatta', cloth: [Y, W], extra: 'jhumka', eyes: 'happy', mouth: 'smile', bindi: true, nose: true },
  { bg: ['#fff8dc', '#ffe48a', W], back: 'window', skin: 3, hair: 'lob', tone: '#2a1c16', wear: 'turtle', cloth: [K, Y], extra: 'none', eyes: 'glance', mouth: 'soft', face: 2 },
  { bg: ['#ffd44d', Y, P], skin: 4, hair: 'side', tone: '#15100e', wear: 'saree', cloth: [W, Y], extra: 'bloom', eyes: 'open', mouth: 'smile', bindi: true, face: 3 },
  { bg: [W, P, '#ffe48a'], back: 'sun', skin: 0, hair: 'half', tone: '#2e1f18', wear: 'jacket', cloth: [Y, K], extra: 'hoops', eyes: 'open', mouth: 'grin', face: 2, nose: true },
  { bg: ['#fff8dc', '#ffe48a', W], skin: 1, hair: 'bun', tone: '#1c1411', wear: 'saree', cloth: [K, Y], extra: 'tikka', eyes: 'happy', mouth: 'soft', face: 1, bindi: true },
  { bg: ['#ffd44d', Y, P], back: 'window', skin: 2, hair: 'curly', tone: '#18110f', wear: 'stripes', cloth: [W, K], extra: 'band', eyes: 'happy', mouth: 'grin', face: 1 },
  { bg: [W, P, '#ffe48a'], skin: 3, hair: 'pixie', tone: '#2b1d17', wear: 'shirt', cloth: [Y, W], extra: 'none', eyes: 'open', mouth: 'smile', face: 3 },
  { bg: ['#ffd44d', Y, P], back: 'sun', skin: 0, hair: 'buns', tone: '#261914', wear: 'hoodie', cloth: [W, Y], extra: 'none', eyes: 'open', mouth: 'soft', face: 1 },
  { bg: ['#fff8dc', '#ffe48a', W], back: 'window', skin: 4, hair: 'braid', tone: '#130e0c', wear: 'kurta', cloth: [W, Y], extra: 'specs', eyes: 'open', mouth: 'soft' },
  { bg: [W, P, '#ffe48a'], back: 'sun', skin: 1, hair: 'fringe', tone: '#201612', wear: 'jacket', cloth: [K, W], extra: 'hoops', eyes: 'glance', mouth: 'soft', face: 2 },
  { bg: ['#fff8dc', '#ffe48a', W], skin: 3, hair: 'lob', tone: '#35231a', wear: 'hoodie', cloth: [Y, K], extra: 'phones', eyes: 'open', mouth: 'smile', face: 1 },
  { bg: ['#ffd44d', Y, P], back: 'window', skin: 2, hair: 'pony', tone: '#17110e', wear: 'stripes', cloth: [Y, W], extra: 'hoops', eyes: 'happy', mouth: 'grin', face: 3, nose: true },
  { bg: [W, P, '#ffe48a'], skin: 0, hair: 'long', tone: '#2c1d17', wear: 'dupatta', cloth: [K, Y], extra: 'tikka', eyes: 'open', mouth: 'smile', face: 2, nose: true },
  { bg: ['#fff8dc', '#ffe48a', W], back: 'sun', skin: 1, hair: 'half', tone: '#1b1310', wear: 'turtle', cloth: [W, K], extra: 'specs', eyes: 'happy', mouth: 'soft' },
  { bg: ['#ffd44d', Y, P], skin: 3, hair: 'pixie', tone: '#33221a', wear: 'jacket', cloth: [W, K], extra: 'glasses', eyes: 'glance', mouth: 'grin', face: 1 },
  { bg: [W, P, '#ffe48a'], back: 'window', skin: 2, hair: 'fringe', tone: '#16100e', wear: 'tee', cloth: [K, Y], extra: 'bloom', eyes: 'happy', mouth: 'smile' },
  { bg: ['#fff8dc', '#ffe48a', W], back: 'sun', skin: 0, hair: 'side', tone: '#291b15', wear: 'shirt', cloth: [K, Y], extra: 'band', eyes: 'open', mouth: 'smile', face: 3 },
  { bg: ['#ffd44d', Y, P], skin: 1, hair: 'long', tone: '#1f1613', wear: 'kurta', cloth: [W, Y], extra: 'jasmine', bindi: true },
];
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const pick = (id: string): Look => {
  const d = /^demo-host-(\d+)$/.exec(id); if (d && LOOKS[+d[1]]) return LOOKS[+d[1]]; if (id === 'demo-login-host') return LOOKS[24];
  const h = hash(id); return { ...LOOKS[h % LOOKS.length], skin: (h >>> 17) % 5, bg: LOOKS[(h >>> 9) % LOOKS.length].bg, back: LOOKS[(h >>> 13) % LOOKS.length].back };
};
/** Yellow clothes would vanish on a yellow panel, so callers pick the pale one. */
export const wearsYellow = (id: string) => pick(id).cloth[0] === Y;
const FACE = ['M200 106c-50 0-76 36-76 92 0 58 34 104 76 104s76-46 76-104c0-56-26-92-76-92z', 'M200 108c-52 0-78 36-78 90 0 62 34 100 78 100s78-38 78-100c0-54-26-90-78-90z', 'M200 106c-50 0-76 36-76 90 0 46 22 76 48 98 18 15 38 15 56 0 26-22 48-52 48-98 0-54-26-90-76-90z', 'M200 106c-50 0-75 36-75 90 0 42 9 70 29 90 25 22 67 22 92 0 20-20 29-48 29-90 0-54-25-90-75-90z'];
const CENTRE = 'M200 98c-56 0-86 40-80 112 8-36 38-60 80-94 42 34 72 58 80 94 6-72-24-112-80-112z', BANGS = 'M200 92c-60 0-92 44-84 124 6-18 10-30 14-40 44 6 98 6 140 0 4 10 8 22 14 40 8-80-24-124-84-124z', SWEPT = 'M164 102c-36 12-50 54-44 112 8-42 26-70 48-90 28 36 88 38 112 90 8-68-16-118-76-118-16 0-28 2-40 6z';
const LONG = 'M200 88c-72 0-106 50-104 118 1 60-22 92-18 148 3 40 34 58 62 50h120c30 8 58-12 60-50 4-56-15-88-16-148-2-70-32-118-104-118z', CAP = 'M200 96c-64 0-96 44-94 106 1 32 8 54 20 70h148c12-16 19-38 20-70 2-62-30-106-94-106z';
const Flower = ({ x, y, r = 7 }: { x: number; y: number; r?: number }) => <g transform={`translate(${x} ${y})`}>{[0, 72, 144, 216, 288].map(a => <ellipse key={a} cx={0} cy={-r * 0.72} rx={r * 0.5} ry={r * 0.78} fill="#ffffff" transform={`rotate(${a})`} />)}<circle r={r * 0.3} fill="#ffc81e" /></g>;

export const Portrait = memo(function Portrait({ id, className = '', bare }: { id: string; className?: string; bare?: boolean }) {
  const k = pick(id), [s, sd] = SKIN[k.skin], u = (bare ? 'q' : 'p') + hash(id).toString(36), h = k.tone;
  return <svg className={className} viewBox={bare ? '10 24 380 496' : '0 0 400 520'} preserveAspectRatio={bare ? 'xMidYMax meet' : 'xMidYMin slice'} aria-hidden="true">
    <defs>
      <linearGradient id={u + 'b'} x1="0" y1="0" x2="0.5" y2="1"><stop stopColor={k.bg[0]} /><stop offset="1" stopColor={k.bg[1]} /></linearGradient>
      <radialGradient id={u + 'l'} cx=".5" cy=".42" r=".5"><stop stopColor={k.bg[2]} stopOpacity=".8" /><stop offset="1" stopColor={k.bg[2]} stopOpacity="0" /></radialGradient>
      <linearGradient id={u + 's'} x1="0" y1="0" x2="1" y2=".7"><stop offset=".45" stopColor={s} /><stop offset="1" stopColor={sd} /></linearGradient>
      <linearGradient id={u + 'c'} x1="0" y1="0" x2="1" y2="1"><stop stopColor={k.cloth[0]} /><stop offset="1" stopColor={k.cloth[0]} /></linearGradient>
      <linearGradient id={u + 'v'} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ffffff" stopOpacity=".18" /><stop offset=".45" stopColor="#ffffff" stopOpacity="0" /><stop offset="1" stopColor="#1a1a1a" stopOpacity=".08" /></linearGradient>
      <clipPath id={u + 'n'}><path d="M172 268h56v60c0 26-56 26-56 0z" /></clipPath>
    </defs>
    {!bare && <><rect width="400" height="520" fill={`url(#${u}b)`} />{k.back === 'sun' ? <g fill="none" stroke={k.bg[2]}><circle cx="200" cy="214" r="158" fill={k.bg[2]} fillOpacity=".55" stroke="none" /><circle cx="200" cy="214" r="174" strokeWidth="2.5" />{Array.from({ length: 24 }, (_, i) => <path key={i} d="M200 28V6" strokeWidth="6" strokeLinecap="round" transform={`rotate(${i * 15} 200 214)`} />)}</g>
      : k.back === 'window' ? <g><path d="M46 540V204a154 154 0 0 1 308 0v336z" fill={k.bg[2]} opacity=".55" /><path d="M60 540V204a140 140 0 0 1 280 0v336" fill="none" stroke={k.bg[2]} strokeWidth="2.5" /></g>
      : <g><path d="M44 540V228c0-34 18-44 30-70 10-24 34-30 52-48 20-20 48-28 74-58 26 30 54 38 74 58 18 18 42 24 52 48 12 26 30 36 30 70v312z" fill={k.bg[2]} opacity=".55" /><path d="M44 540V228c0-34 18-44 30-70 10-24 34-30 52-48 20-20 48-28 74-58 26 30 54 38 74 58 18 18 42 24 52 48 12 26 30 36 30 70v312z" fill="none" stroke={k.bg[2]} strokeOpacity=".9" strokeWidth="2.5" transform="translate(200 300) scale(.93) translate(-200 -300)" /></g>}<rect width="400" height="520" fill={`url(#${u}l)`} /></>}
    {/* hair behind */}
    <g fill={h}>
      {(k.hair === 'long' || k.hair === 'fringe' || k.hair === 'half') && <path d={LONG} />}
      {k.hair === 'half' && <><circle cx="200" cy="74" r="33" /><path d="M172 98h56" stroke={Y} strokeWidth="7" strokeLinecap="round" /></>}
      {k.hair === 'waves' && <path d="M200 86c-74 0-108 50-104 118 2 26-22 38-18 64 4 22-16 34-10 60 6 28 4 46 30 62h204c26-16 24-34 30-62 6-26-14-38-10-60 4-26-20-38-18-64 4-68-30-118-104-118z" />}
      {k.hair === 'lob' && <path d="M200 88c-74 0-108 50-104 120 1 40-4 68-8 96 22 16 50 18 64 10h96c14 8 42 6 64-10-4-28-9-56-8-96 4-70-30-120-104-120z" />}
      {(k.hair === 'twin' || k.hair === 'side') && <path d={CAP} />}
      {k.hair === 'buns' && <><circle cx="128" cy="104" r="38" /><circle cx="272" cy="104" r="38" /><path d={CAP} /></>}
      {k.hair === 'pixie' && <path d="M200 90c-66 0-94 44-92 104 1 26 5 42 12 54h160c7-12 11-28 12-54 2-60-26-104-92-104z" />}
      {k.hair === 'braid' && <><path d="M200 90c-66 0-98 46-96 112 1 40 14 70 34 90h124c20-20 33-50 34-90 2-66-30-112-96-112z" />{[0, 1, 2, 3, 4, 5].map(i => <path key={i} d={`M${276 - i * 2} ${282 + i * 33}c26 0 32 18 14 36-12 8-24 8-34 0-14-18-4-36 20-36z`} />)}</>}
      {k.hair === 'bun' && <><circle cx="200" cy="82" r="46" /><path d={CAP} /></>}
      {k.hair === 'bob' && <path d="M200 86c-76 0-112 50-110 122 1 42-6 66-10 92 34 22 66 18 80 10h80c14 8 46 12 80-10-4-26-9-50-10-92-2-72-34-122-110-122z" />}
      {k.hair === 'pony' && <><path d="M200 92c-64 0-94 44-92 108 1 34 8 56 20 72h144c12-16 19-38 20-72 2-64-28-108-92-108z" /><path d="M262 108c62-20 96 30 88 100-5 44-2 78 14 104-44 4-74-24-76-72-1-40 4-74-26-132z" /></>}
      {k.hair === 'curly' && [[200, 104, 62], [140, 122, 50], [262, 122, 50], [106, 170, 44], [296, 170, 44], [96, 224, 44], [306, 224, 44], [104, 278, 42], [298, 278, 42], [128, 318, 34], [274, 318, 34]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}
    </g>
    {/* neck and body */}
    <path d="M172 262h56v52c0 12 14 20 36 28l-64 60-64-60c22-8 36-16 36-28z" fill={`url(#${u}s)`} />
    <ellipse cx="196" cy="280" rx="40" ry="26" fill={sd} opacity=".75" clipPath={`url(#${u}n)`} />
    {k.wear === 'saree' ? <><path d="M20 540c0-110 40-170 122-198 14 44 102 44 116 0 82 28 122 88 122 198z" fill={`url(#${u}s)`} /><path d="M52 540c0-84 20-138 64-174 40 46 128 46 168 0 44 36 64 90 64 174z" fill={k.cloth[1]} /><path d="M20 540c0-112 36-168 116-196 34 70 116 126 208 196z" fill={`url(#${u}c)`} /><path d="M136 344c34 70 116 126 208 196" fill="none" stroke={k.cloth[1]} strokeWidth="11" /><path d="M118 354c36 72 112 130 190 186" fill="none" stroke={k.cloth[1]} strokeWidth="2.500" strokeDasharray="1 9" strokeLinecap="round" /><path d="M158 336c10 40 74 40 84 0" fill="none" stroke="#ffc81e" strokeWidth="5" strokeLinecap="round" /><circle cx="200" cy="369" r="7" fill="#ffc81e" /></>
      : k.wear === 'kurta' ? <><path d="M20 540c0-112 38-172 122-200l58 66 58-66c84 28 122 88 122 200z" fill={`url(#${u}c)`} /><path d="M142 340l58 66 58-66" fill="none" stroke={k.cloth[1]} strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" /><path d="M200 410v120" stroke={k.cloth[1]} strokeWidth="3" />{[436, 466, 496].map(y => <circle key={y} cx="200" cy={y} r="5" fill={k.cloth[1]} />)}</>
      : k.wear === 'hoodie' ? <><path d="M16 540c0-112 36-166 112-194 20 46 124 46 144 0 76 28 112 82 112 194z" fill={`url(#${u}c)`} /><path d="M120 348c8-28 34-38 48-34-6 44 70 44 64 0 14-4 40 6 48 34-14 60-146 60-160 0z" fill={k.cloth[0]} /><path d="M120 348c14 60 146 60 160 0" fill="none" stroke="#fff" strokeOpacity=".16" strokeWidth="4" /><path d="M176 392v62M224 392v54" stroke={k.cloth[1]} strokeWidth="5" strokeLinecap="round" /></>
      : k.wear === 'shirt' ? <><path d="M20 540c0-112 38-172 122-200l58 78 58-78c84 28 122 88 122 200z" fill={`url(#${u}c)`} /><path d="M146 330l-22 18 34 62 42 8zM254 330l22 18-34 62-42 8z" fill={k.cloth[0]} stroke={k.cloth[1]} strokeWidth="4" strokeLinejoin="round" /><path d="M200 420v120" stroke={k.cloth[1]} strokeWidth="3" />{[450, 490].map(y => <circle key={y} cx="211" cy={y} r="4.500" fill={k.cloth[1]} />)}</>
      : k.wear === 'turtle' ? <><path d="M20 540c0-112 36-168 128-198h104c92 30 128 86 128 198z" fill={`url(#${u}c)`} /><path d="M164 306c22 12 50 12 72 0l10 44c-26 18-66 18-92 0z" fill={k.cloth[0]} stroke={k.cloth[1]} strokeWidth="3.500" strokeLinejoin="round" /></>
      : k.wear === 'dupatta' ? <><path d="M20 540c0-112 38-172 122-200 10 58 106 58 116 0 84 28 122 88 122 200z" fill={`url(#${u}c)`} /><path d="M142 342c10 56 106 56 116 0" fill="none" stroke={k.cloth[1]} strokeWidth="7" /><path d="M128 344c-60 22-96 72-104 196h84c0-90 14-150 48-180zM272 344c60 22 96 72 104 196h-84c0-90-14-150-48-180z" fill={k.cloth[1]} /><path d="M100 540c0-90 16-146 46-176M300 540c0-90-16-146-46-176" fill="none" stroke={k.cloth[0]} strokeWidth="4" strokeDasharray="1 10" strokeLinecap="round" /></>
      : k.wear === 'jacket' ? <><path d="M60 540c10-120 40-172 78-196 14 48 110 48 124 0 38 24 68 76 78 196z" fill={k.cloth[1]} /><path d="M20 540c0-112 38-172 116-198l44 198zM380 540c0-112-38-172-116-198l-44 198z" fill={`url(#${u}c)`} /><path d="M136 342l-18 44 30 12-12 24 44 118M264 342l18 44-30 12 12 24-44 118" fill="none" stroke={k.cloth[1]} strokeWidth="4" strokeLinejoin="round" /></>
      : <><path d="M20 540c0-112 38-168 118-196 14 48 110 48 124 0 80 28 118 84 118 196z" fill={`url(#${u}c)`} />{k.wear === 'stripes' && <path d="M84 402c70 24 162 24 232 0M52 440c90 28 206 28 296 0M34 480c104 28 228 28 332 0M26 518c110 26 238 26 348 0" fill="none" stroke={k.cloth[1]} strokeWidth="11" />}<path d="M138 344c14 48 110 48 124 0" fill="none" stroke={k.cloth[1]} strokeWidth="8" strokeLinecap="round" /></>}
    {/* face */}
    <ellipse cx="125" cy="212" rx="13" ry="20" fill={sd} /><ellipse cx="275" cy="212" rx="13" ry="20" fill={sd} />
    <path d={FACE[k.face ?? 0]} fill={`url(#${u}s)`} />
    <ellipse cx="152" cy="240" rx="17" ry="11" fill={sd} opacity=".45" /><ellipse cx="248" cy="240" rx="17" ry="11" fill={sd} opacity=".45" />
    <g fill="none" stroke={h} strokeLinecap="round"><path d="M146 187c9-8 24-8 33-2M221 185c9-6 24-6 33 2" strokeWidth="5" />{!k.eyes && <><path d="M148 212c7 9 22 9 30 0M222 212c8 9 23 9 30 0" strokeWidth="4.500" /><path d="M148 212l-6-3M252 212l6-3" strokeWidth="3.500" /></>}{k.eyes === 'happy' && <path d="M147 217c7-12 24-12 31 0M222 217c7-12 24-12 31 0" strokeWidth="5" />}</g>
    {(k.eyes === 'open' || k.eyes === 'glance') && [163, 237].map(x => <g key={x}><path d={`M${x - 17} 213c7-13 27-13 34 0-7 10-27 10-34 0z`} fill="#fff" /><circle cx={x + (k.eyes === 'glance' ? 6 : 0)} cy="211.500" r="7.500" fill={h} /><circle cx={x + (k.eyes === 'glance' ? 8 : 2.5)} cy="209" r="2.200" fill="#fff" /><path d={`M${x - 18} 213c7-15 29-15 36 0`} fill="none" stroke={h} strokeWidth="4.500" strokeLinecap="round" /><path d={x < 200 ? 'M145 213l-6-4' : 'M255 213l6-4'} stroke={h} strokeWidth="3.500" strokeLinecap="round" /></g>)}
    <path d="M200 208c-2 14-8 22-6 28 2 4 8 4 12 2" fill="none" stroke={sd} strokeWidth="4" strokeLinecap="round" />
    {!k.mouth && <><path d="M180 259c10-5 15-4 20-1 5-3 10-4 20 1-6 13-34 13-40 0z" fill="#8a4a33" /><path d="M180 259c12 3 28 3 40 0" fill="none" stroke="#5e2f20" strokeWidth="2" strokeLinecap="round" /></>}
    {k.mouth === 'soft' && <><path d="M179 257c10-3 16-3 21-1 5-2 11-2 21 1-7 14-35 14-42 0z" fill="#8a4a33" /><path d="M177 256c13 7 33 7 46 0" fill="none" stroke="#5e2f20" strokeWidth="2.500" strokeLinecap="round" /></>}
    {k.mouth === 'smile' && <><path d="M175 254c16 5 34 5 50 0-6 22-44 22-50 0z" fill="#8a4a33" /><path d="M181 257.500c13 3 25 3 38 0-5 9-33 9-38 0z" fill="#fff" /></>}
    {k.mouth === 'grin' && <><path d="M170 251c19 5 41 5 60 0-5 32-55 32-60 0z" fill="#5e2f20" /><path d="M174 253c17 4 35 4 52 0-3 11-49 11-52 0z" fill="#fff" /><path d="M170 251c19 5 41 5 60 0-5 32-55 32-60 0z" fill="none" stroke="#8a4a33" strokeWidth="4" strokeLinejoin="round" /></>}
    {k.nose && <circle cx="211" cy="235" r="3.200" fill="#ffc81e" />}
    {k.bindi && <circle cx="200" cy="174" r="5.500" fill="#1a1a1a" />}
    {/* hair in front */}
    <g fill={h}>
      {['long', 'braid', 'bun', 'lob', 'twin', 'half', 'buns'].includes(k.hair) && <path d={CENTRE} />}
      {k.hair === 'fringe' && <path d={BANGS} />}
      {(k.hair === 'waves' || k.hair === 'side') && <path d={SWEPT} />}
      {k.hair === 'side' && <path d="M122 176c-30 50-34 96-28 150 4 40-14 66 2 98 14 28 50 22 58-10 8-36-12-62-10-98 2-40-14-56-20-84z" />}
      {k.hair === 'twin' && [112, 288].map(x => <g key={x}>{[0, 1, 2, 3, 4].map(i => <path key={i} d={`M${x} ${262 + i * 31}c25 0 30 18 14 35-9 7-19 7-28 0-16-17-11-35 14-35z`} />)}<path d={`M${x - 9} 418h18l5 34c-9 8-19 8-28 0z`} /><path d={`M${x - 11} 419h22`} stroke={k.cloth[0] === Y ? W : Y} strokeWidth="9" strokeLinecap="round" /></g>)}
      {k.hair === 'pixie' && <path d="M118 212c-10-74 26-118 86-118 54 0 84 42 78 112-6-24-14-38-24-48-38 8-88 0-112-18-14 16-24 40-28 72z" />}
      {k.hair === 'bob' && <path d={BANGS} />}
      {k.hair === 'pony' && <path d="M200 98c-58 0-86 42-79 112 6-30 22-50 40-60 40 4 84-8 98-24 12 18 18 48 20 84 7-70-21-112-79-112z" />}
      {k.hair === 'curly' && [[200, 112, 34], [162, 124, 30], [238, 124, 30], [134, 152, 24], [266, 152, 24]].map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}
    </g>
    <path d="M150 122c16-14 34-19 52-19" fill="none" stroke="#fff" strokeOpacity=".16" strokeWidth="8" strokeLinecap="round" />
    <path d="M32 500c6-78 38-124 100-146" fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth="4" strokeLinecap="round" />
    {!bare && <rect width="400" height="520" fill={`url(#${u}v)`} />}
    {k.extra === 'jhumka' && [125, 275].map(x => <g key={x} fill="#ffc81e"><circle cx={x} cy="236" r="5" /><path d={`M${x - 11} 258c0-20 22-20 22 0z`} /><circle cx={x} cy="263" r="3.500" /></g>)}
    {k.extra === 'jasmine' && <>{(k.hair === 'braid' ? [[110, 168], [102, 186], [100, 206], [288, 168], [297, 186], [300, 206], [299, 226], [294, 246], [286, 264]] : [[284, 160], [294, 178], [299, 198], [301, 218], [303, 238], [306, 258]]).map(([x, y], i) => <Flower key={i} x={x} y={y} r={12} />)}<circle cx="125" cy="236" r="5" fill="#ffc81e" /><circle cx="275" cy="236" r="5" fill="#ffc81e" /></>}
    {k.extra === 'phones' && <><path d="M116 204c-6-140 174-140 168 0" fill="none" stroke="#fff" strokeWidth="13" strokeLinecap="round" /><rect x="98" y="186" width="32" height="58" rx="16" fill="#fff" /><rect x="270" y="186" width="32" height="58" rx="16" fill="#fff" /><rect x="98" y="198" width="12" height="34" rx="6" fill="#ffc81e" /><rect x="290" y="198" width="12" height="34" rx="6" fill="#ffc81e" /></>}
    {k.extra === 'hoops' && [122, 278].map(x => <circle key={x} cx={x} cy="246" r="14" fill="none" stroke="#ffc81e" strokeWidth="5" />)}
    {k.extra === 'tikka' && <g fill="#ffc81e"><path d="M200 100v46" stroke="#ffc81e" strokeWidth="4" strokeDasharray="1 7" strokeLinecap="round" /><circle cx="200" cy="152" r="9" /><circle cx="200" cy="152" r="3.500" fill="#fff" /><circle cx="200" cy="166" r="3.500" />{[125, 275].map(x => <g key={x}><circle cx={x} cy="236" r="5" /><path d={`M${x} 242l9 14-9 14-9-14z`} /></g>)}</g>}
    {k.extra === 'band' && <><path d="M112 168c14-88 162-88 176 0" fill="none" stroke={k.bg[0] === W ? Y : W} strokeWidth="15" strokeLinecap="round" />{[125, 275].map(x => <circle key={x} cx={x} cy="238" r="6" fill="#ffc81e" />)}</>}
    {k.extra === 'bloom' && <><Flower x={280} y={158} r={27} /><Flower x={296} y={196} r={17} />{[125, 275].map(x => <circle key={x} cx={x} cy="238" r="6" fill="#ffc81e" />)}</>}
    {k.extra === 'specs' && <g fill="#fff" fillOpacity=".14" stroke="#1a1a1a" strokeWidth="5" strokeLinejoin="round"><rect x="136" y="190" width="54" height="40" rx="11" /><rect x="210" y="190" width="54" height="40" rx="11" /><path d="M190 204c6-4 14-4 20 0M136 204l-12-4M264 204l12-4" fill="none" /></g>}
    {k.extra === 'glasses' && <g fill="#fff" fillOpacity=".14" stroke="#1a1a1a" strokeWidth="5"><circle cx="163" cy="210" r="27" /><circle cx="237" cy="210" r="27" /><path d="M190 206c6-5 14-5 20 0M136 206l-12-4M264 206l12-4" fill="none" /></g>}
  </svg>;
});
const TINT = ['#ffc81e', '#ffe48a', '#fff3c4'];
/** Photo if she has one, a drawing if not. Men are shown by their first letter. */
export function Face({ id, photo, name, className = '' }: { id: string; photo?: string | null; name?: string; className?: string }) {
  if (photo) return <img className={`face ${className}`} src={photo} alt="" draggable={false} />;
  if (name) return <span className={`face mono ${className}`} style={{ background: TINT[hash(id) % 3] }} aria-hidden="true">{[...name][0]?.toUpperCase()}</span>;
  return <Portrait id={id} className={`face ${className}`} />;
}
