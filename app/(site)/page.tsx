'use client';
import Link from 'next/link';
import { Clip, useMotion } from '@/components/Clip';
import { Face } from '@/components/Portrait';
import { Finale, StartBtn } from '@/components/Site';
import { ListenIn, Perks } from '@/components/Scenes';
import { hour, Icon, LangPick } from '@/components/ui';
import { useApp } from '@/lib/client';
import { hostPay, PRODUCTS, TAGS } from '@/shared/pricing';

const TILES = [['yes', 'how2', 'how2b'], ['chat', 'how3', 'how3b'], ['voice', 'vidVoice', 'vidVoiceB'], ['host', 'vidHost', 'vidHostB']] as const;
const Col = ({ c, n }: { c: number; n: number[] }) => <div className={'col c' + c} aria-hidden="true">{n.map(i => <Face key={i} id={'demo-host-' + i} />)}</div>;
export default function Home() {
  const { t, me, count, config } = useApp(), [on, setOn] = useMotion();
  return <>
    <section className="lp-hero"><div className="hero-lang"><LangPick /></div><h1><span>{t('hero1')}</span> <span>{t('hero2')}</span></h1><p>{t('heroSub')}</p>
      <div className="cta"><StartBtn />{!me?.user && <Link className="btn ghost" href="/for-women">{t('navHost')}</Link>}</div>
      {config && <div className="live"><i className={config.open && count ? 'dot' : 'dot off'} />{config.open ? t(config.mode === 'live' ? 'onlineN' : 'onlineT', { n: count ?? 0 }) : t('closedNow', { a: hour(config.hours[0]), b: hour(config.hours[1]) })}</div>}</section>
    <div className="stage"><Col c={0} n={[1, 10, 15]} /><Col c={1} n={[6, 3, 9]} /><Clip name="ask" on={on} label={t('how1b')} /><Col c={2} n={[12, 7, 19]} /><Col c={3} n={[8, 14, 5]} /></div>
    <dl className="facts4">{[['₹0', 'f1'], ['₹' + PRODUCTS.standard.tokens, 'f2'], ['4', 'f3'], ['3', 'f4']].map(([n, k]) => <div key={k}><dt>{t(k)}</dt><dd>{n}</dd></div>)}</dl>
    <section className="lp-sec"><div className="mid-h"><h2>{t('w_fumT')}</h2><p className="sub">{t('w_fumB')}</p></div><ListenIn /></section>
    <section className="lp-sec"><h2>{t('seeT')}</h2>
      <div className="bento">{TILES.map(([n, h, b]) => <article key={n} className={'tile t-' + n}><div><h3>{t(h)}</h3><p>{t(b)}</p></div><Clip name={n} on={on} label={t(h)} /></article>)}</div>
      <div className="bento-foot"><p className="hint">{t('vidNote')}</p><button className="link" onClick={() => setOn(!on)}>{t(on ? 'vidStop' : 'vidPlay')}</button></div></section>
    <section className="lp-sec"><h2>{t('w_perkT')}</h2><Perks list="p" icons={['mic', 'bell', 'plus', 'find', 'wallet', 'moon']} /></section>
    <section className="lp-sec topics"><h2>{t('w_topT')}</h2><div className="belt-w"><div className="belt" aria-hidden="true">{[0, 1].map(k => <div key={k}>{TAGS.map((x, i) => <span key={x}><Face id={'demo-host-' + (i + k * 12)} />{t('t_' + x)}</span>)}</div>)}</div></div></section>
    <section className="lp-sec doors">
      <Link href="/pricing"><h2>{t('priceT')}</h2><ul className="d-price">{(['standard', 'voice'] as const).map(k => <li key={k}><strong>₹{PRODUCTS[k].tokens}</strong>{t('k_' + k)}</li>)}</ul><span className="go">{t('goPrice')}<Icon n="up" /></span></Link>
      <Link href="/safety"><h2>{t('safeH')}</h2><ul className="d-safe">{[1, 2, 3, 4].map(i => <li key={i}><Icon n="check" size={20} />{t('v' + i)}</li>)}</ul><span className="go">{t('goSafe')}<Icon n="up" /></span></Link>
      <Link href="/for-women" className="y"><h2>{t('hostT')}</h2><div className="d-host" aria-hidden="true">{[10, 7, 17].map(i => <Face key={i} id={'demo-host-' + i} />)}</div><p>{t('k_voice')}: {t('youEarn', { n: hostPay(PRODUCTS.voice.tokens) })}</p><span className="go">{t('goHost')}<Icon n="up" /></span></Link>
    </section>
    <Finale /></>;
}
