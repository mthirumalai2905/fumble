'use client';
import { useState } from 'react';
import { Receipt } from '@/components/Scenes';
import { Faq, Finale, Head, KINDS, Outcomes, Plans } from '@/components/Site';
import { Icon } from '@/components/ui';
import { useApp } from '@/lib/client';
import { DEFAULT_LIMIT, PACKS, PRODUCTS, ROSE } from '@/shared/pricing';
export default function Pricing() {
  const { t } = useApp(), [b, setB] = useState(500), rs = (n: number) => '₹' + n.toLocaleString('en-IN'), got = KINDS.map(k => [k, Math.floor(b / PRODUCTS[k].tokens)] as const).filter(([, n]) => n);
  return <><Head title={t('w_prH')} sub={t('w_prS')} /><Receipt />
    <section className="lp-sec"><h2>{t('w_ratesT')}</h2><p className="sub">{t('rateNote')}</p><Plans /><p className="rose"><Icon n="rose" />{t('k_rose')}, ₹{ROSE}. {t('d_rose')}</p></section>
    <section className="lp-sec gets"><div><h2>{t('w_bT')}</h2><p className="sub">{t('w_bB')}</p><div className="amts" role="group" aria-label={t('packT')}>{PACKS.map(p => <button key={p} aria-pressed={p === b} onClick={() => setB(p)}>{rs(p)}</button>)}</div></div>
      <ul aria-live="polite">{got.map(([k, n], i) => <li key={k + b}>{i > 0 && <i>{t('w_or')}</i>}<strong>{n}</strong><span>{t('k_' + k)}<small>{t('d_standard', { m: PRODUCTS[k].minutes })}</small></span></li>)}</ul></section>
    <Outcomes />
    <section className="lp-sec duo"><div><h2>{t('capT')}</h2><p>{t('capB', { n: DEFAULT_LIMIT.toLocaleString('en-IN') })}</p></div><div className="y"><h2>{t('w_noT')}</h2><ul className="rules zero-l">{[1, 2, 3, 4].map(i => <li key={i}><b>₹0</b>{t('w_n' + i)}</li>)}</ul></div></section>
    <section className="lp-sec split"><h2>{t('faqT')}</h2><Faq items={[['q5', 'q5b'], ['w_q4', 'w_a4'], ['w_q5', 'w_a5']]} /></section>
    <Finale line="w_endPrice" who={[8, 22, 12]} /></>;
}
