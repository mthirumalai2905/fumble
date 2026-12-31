'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Face } from '@/components/Portrait';
import { Bubbles, Duet } from '@/components/Scenes';
import { Finale, Head, KINDS } from '@/components/Site';
import { Icon } from '@/components/ui';
import { useApp } from '@/lib/client';
import { PRODUCTS } from '@/shared/pricing';
import { FLOW } from '@/shared/web';

const TOPICS = ['music', 'food', 'films', 'cricket', 'travel', 'books'] as const;
export default function How() {
  const { t, lang } = useApp(), [top, setTop] = useState<string>('music'), her = lang === 'ta' ? { id: 7, n: 'Kavya' } : { id: 10, n: 'Simran' };
  const yes = <span className="tk"><Icon n="check" size={20} /><span className="sr">{t('w_yesS')}</span></span>, no = <span className="mute">{t('w_noS')}</span>;
  return <><Head title={t('howH')} sub={t('howS')} />
    <Duet host={her.id} name={her.n}><Bubbles key={lang} lines={FLOW[lang]} name={her.n} /></Duet>
    <ol className="steps3 lp-sec">
      <li><div><span className="n" aria-hidden="true">1</span><h2>{t('w_s1')}</h2><p>{t('w_s1b')}</p></div><div className="pad fan" aria-hidden="true">{[19, 6, 13].map(i => <Face key={i} id={'demo-host-' + i} />)}</div></li>
      <li><div><span className="n" aria-hidden="true">2</span><h2>{t('w_s2')}</h2><p>{t('w_s2b')}</p></div><div className="pad fork"><div><p className="b her">{t('w_yes')}</p><b><Icon n="chat" />{t('w_open')}</b></div><div><p className="b her">{t('w_no')}</p><b><Icon n="wallet" />{t('w_backN', { n: PRODUCTS.standard.tokens })}</b></div></div></li></ol>
    <section className="lp-sec"><h2>{t('w_tlT')}</h2><ol className="tl">{['0:00', '0:20', '10:00', '15:00'].map((x, i) => <li key={x}><time>{x}</time><h3>{t('w_tl' + (i + 1))}</h3><p>{t(`w_tl${i + 1}b`)}</p></li>)}</ol></section>
    <section className="lp-sec opener"><div><h2>{t('w_openT')}</h2><p className="sub">{t('w_openB')}</p><div className="chips">{TOPICS.map(x => <button key={x} className="chip" aria-pressed={top === x} onClick={() => setTop(x)}>{t('t_' + x)}</button>)}</div></div><p key={top} className="b me big" aria-live="polite">{t('w_o_' + top)}</p></section>
    <section className="lp-sec"><h2>{t('w_cmpT')}</h2><div className="cmp-w"><table className="cmp"><thead><tr><td />{KINDS.map(k => <th key={k} scope="col">{t('k_' + k)}</th>)}</tr></thead><tbody>
      <tr><th scope="row">{t('w_c2')}</th><td>{t('w_text')}</td><td>{t('w_text')}</td><td>{t('voiceTag')}</td></tr>
      <tr><th scope="row">{t('w_c1')}</th>{KINDS.map(k => <td key={k}>{t('d_standard', { m: PRODUCTS[k].minutes })}</td>)}</tr>
      <tr><th scope="row">{t('w_c3')}</th><td>{no}</td><td>{yes}</td><td>{no}</td></tr><tr><th scope="row">{t('w_c4')}</th><td>{no}</td><td>{yes}</td><td>{no}</td></tr>
      <tr><th scope="row">{t('w_c5')}</th><td>{yes}</td><td>{yes}</td><td>{yes}</td></tr>
      <tr className="p"><th scope="row">{t('w_c6')}</th>{KINDS.map(k => <td key={k}>₹{PRODUCTS[k].tokens}</td>)}</tr></tbody></table></div><Link className="more-l" href="/pricing">{t('goPrice')}</Link></section>
    <Finale line="w_endHow" who={[19, 10, 7]} /></>;
}
