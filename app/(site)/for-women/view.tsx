'use client';
import { useState } from 'react';
import { Clip, useMotion } from '@/components/Clip';
import { Duet, Incoming, Perks } from '@/components/Scenes';
import { Faq, Finale, Head, KINDS, StartBtn } from '@/components/Site';
import { Icon } from '@/components/ui';
import { useApp } from '@/lib/client';
import { hostPay, PRODUCTS } from '@/shared/pricing';
export default function Women() {
  const { t } = useApp(), [on] = useMotion(), [v, set] = useState({ a: 4, b: 1, c: 4 });
  const week = (v.a * hostPay(PRODUCTS.standard.tokens) + v.b * hostPay(PRODUCTS.voice.tokens)) * v.c;
  return <><Head title={t('womH')} sub={t('hostSub')}><StartBtn host /></Head>
    <Duet host={20} flip><Incoming /></Duet>
    <section className="lp-sec"><h2>{t('w_wpT')}</h2><Perks list="w" icons={['moon', 'rupee', 'x', 'shield', 'me', 'heart']} /></section>
    <section className="calc gap"><div><h2>{t('calcT')}</h2>{([['a', 'calcA', 0, 12], ['b', 'calcB', 0, 4], ['c', 'calcC', 1, 7]] as const).map(([k, l, min, max]) => <label key={k}><span>{t(l)}<b>{v[k]}</b></span><input type="range" min={min} max={max} value={v[k]} onChange={e => set({ ...v, [k]: +e.target.value })} /></label>)}</div>
      <div className="calc-out"><output aria-live="polite">₹{week.toLocaleString('en-IN')}</output><b>{t('calcW')}</b><p>{t('calcN')}</p></div></section>
    <section className="lp-sec split mid"><div className="pad"><Clip name="host" on={on} label={t('vidHost')} /></div><div><h2>{t('vidHost')}</h2><p className="sub">{t('vidHostB')}</p>
      <ul className="pay">{KINDS.map(k => <li key={k}><span>{t('k_' + k)}<small>{t('d_standard', { m: PRODUCTS[k].minutes })}</small></span><strong>₹{hostPay(PRODUCTS[k].tokens)}</strong></li>)}</ul><p className="hint">{t('vidNote')}</p></div></section>
    <section className="lp-sec night"><h2>{t('w_dayT')}</h2><ol>{['8:30', '8:40', '9:15', '9:50', '10:30'].map((x, i) => <li key={x}><time>{x}</time><p>{t('w_d' + (i + 1))}</p></li>)}</ol></section>
    <section className="lp-sec never"><h2>{t('w_nvT')}</h2><ul>{[1, 2, 3, 4].map(i => <li key={i}><Icon n="x" size={26} />{t('w_nv' + i)}</li>)}</ul></section>
    <section className="lp-sec"><h2>{t('joinT')}</h2><ol className="join">{[1, 2, 3, 4].map(i => <li key={i}><span aria-hidden="true">{i}</span>{t('j' + i)}</li>)}</ol></section>
    <section className="lp-sec split"><h2>{t('faqT')}</h2><Faq items={[['q6', 'q6b'], ['w_q7', 'w_a7'], ['w_q8', 'w_a8']]} /></section>
    <Finale host line="w_endWom" who={[15, 20, 11]} /></>;
}
