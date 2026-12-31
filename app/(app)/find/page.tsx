'use client';
import { useMemo, useRef, useState } from 'react';
import { AskSheet } from '@/components/Ask';
import { Face } from '@/components/Portrait';
import { Btn, Empty, hour, Icon, Loading, Sheet, when } from '@/components/ui';
import { api, useApp, useData } from '@/lib/client';
import { LANGS, PRODUCTS, TAGS } from '@/shared/pricing';

export default function Find() {
  const { t, me, lang } = useApp(), [d, reload, setD] = useData<any>('/discover', ['count', 'me']);
  const [filter, setFilter] = useState<string[]>([]), [seen, setSeen] = useState<Set<string>>(new Set()), [ask, setAsk] = useState<any>(null), [info, setInfo] = useState<any>(null);
  const top = useRef<HTMLElement>(null), drag = useRef<{ x: number; y: number; dx: number } | null>(null);
  const tags = useMemo(() => TAGS.filter(x => d?.hosts.some((h: any) => h.tags.includes(x))), [d]);
  if (!d) return <Loading />;
  if (me.user.breakUntil) return <Empty seed="rest" title={t('onBreak', { d: when(me.user.breakUntil, lang) })} body={t('breakB')} />;
  if (!d.open) return <Empty seed="door" title={t('shutT', { a: hour(d.hours[0]) })} body={t('shutB', { a: hour(d.hours[0]), b: hour(d.hours[1]) })} />;
  const match = d.hosts.filter((h: any) => filter.every(f => f === 'voice' ? h.voiceOk : h.langs.includes(f) || h.tags.includes(f))), left = match.filter((h: any) => !seen.has(h.id)), h = left[0], next = left[1];
  const flip = (f: string) => { setFilter(v => v.includes(f) ? v.filter(x => x !== f) : [...v, f]); setSeen(new Set()); };
  const paint = (dx: number, ms = 0) => { const e = top.current; if (!e) return; e.style.transition = ms ? `transform ${ms}ms ease-out` : 'none'; e.style.transform = `translateX(${dx}px) rotate(${dx / 24}deg)`; const [a, b] = [...e.querySelectorAll<HTMLElement>('.stamp')]; a.style.opacity = String(Math.max(0, Math.min(1, dx / 90))); b.style.opacity = String(Math.max(0, Math.min(1, -dx / 90))); };
  const skip = () => { const id = h.id; paint(-700, 220); setTimeout(() => setSeen(s => new Set(s).add(id)), 180); };
  const openAsk = () => { paint(0, 180); if (!h.busy) setAsk(h); };
  const up = () => { const dx = drag.current?.dx ?? 0; drag.current = null; if (dx < -95) skip(); else if (dx > 95) openAsk(); else paint(0, 180); };
  const fav = async () => { const on = !h.fav; setD({ ...d, hosts: d.hosts.map((x: any) => x.id === h.id ? { ...x, fav: on } : x) }); await api('/favs/' + h.id, { on }); };
  return <>
    <div className="filters" role="group" aria-label="Filters"><button className="chip" aria-pressed={!filter.length} onClick={() => { setFilter([]); setSeen(new Set()); }}>{t('all')}</button>{LANGS.map(x => <button key={x} className="chip" aria-pressed={filter.includes(x)} onClick={() => flip(x)}>{t('l_' + x)}</button>)}<button className="chip" aria-pressed={filter.includes('voice')} onClick={() => flip('voice')}>{t('voiceTag')}</button>{tags.map(x => <button key={x} className="chip" aria-pressed={filter.includes(x)} onClick={() => flip(x)}>{t('t_' + x)}</button>)}</div>
    {!h ? <Empty seed="end" title={t(match.length ? 'deckEnd' : 'noneOnline')} body={match.length || !filter.length ? t('deckEndB') : undefined}>{match.length ? <Btn onClick={() => { setSeen(new Set()); return reload(); }}>{t('again')}</Btn> : filter.length ? <Btn onClick={() => setFilter([])}>{t('clearF')}</Btn> : null}</Empty> : <div className="find"><div>
      <div className="deck">{next && <article className="card next" key={next.id} aria-hidden="true"><Card h={next} /></article>}
        <article className="card top-card" key={h.id} ref={top} aria-label={h.alias}
          onPointerDown={e => { if (e.button) return; drag.current = { x: e.clientX, y: e.clientY, dx: 0 }; }} onPointerMove={e => { const s = drag.current; if (!s) return; s.dx = e.clientX - s.x; if (Math.abs(s.dx) > 6 && !e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId); paint(s.dx); }} onPointerUp={up} onPointerCancel={() => { drag.current = null; paint(0, 180); }}>
          <Card h={h} onInfo={() => setInfo(h)} /><span className="stamp yes">{t('ask')}</span><span className="stamp">{t('skip')}</span></article></div>
      <div className="acts"><Btn kind="icon" label={t('skip')} onClick={skip}><Icon n="x" size={26} /></Btn><Btn disabled={h.busy} onClick={openAsk}>{h.busy ? t('inChat') : t('ask')}</Btn><Btn kind="icon" label={h.fav ? t('saved') : t('save')} className={h.fav ? 'on-fav' : ''} onClick={fav}><Icon n="heart" size={26} /></Btn></div></div><aside className="side"><h2>{h.alias}</h2><About h={h} /></aside></div>}
    <Sheet open={!!info} onClose={() => setInfo(null)} title={info?.alias ?? ''}>{info && <><About h={info} /><Btn disabled={info.busy} onClick={() => { setAsk(info); setInfo(null); }}>{info.busy ? t('inChat') : t('ask')}</Btn></>}</Sheet>
    <AskSheet host={ask} onClose={() => setAsk(null)} onSent={() => setSeen(s => new Set(s).add(ask.id))} /></>;
}
function Card({ h, onInfo }: { h: any; onInfo?: () => void }) {
  const { t } = useApp();
  return <><Face id={h.id} photo={h.photo} /><div className="tagl"><span><i className={h.busy ? 'dot off' : 'dot'} />{t(h.busy ? 'inChat' : 'online')}</span>{h.demo && <span className="tst">{t('test')}</span>}</div>
    <div className="info"><div className="row between"><h2>{h.alias}<span className="ver" role="img" aria-label={t('verified')} title={t('verified')}><Icon n="check" size={15} /></span></h2>{onInfo && <button className="more" aria-label={t('more', { n: h.alias })} onPointerDown={e => e.stopPropagation()} onClick={onInfo}><Icon n="up" size={20} /></button>}</div>{h.bio && <p>{h.bio}</p>}<div className="glass">{h.langs.map((l: string) => <span key={l}>{t('l_' + l)}</span>)}{h.tags.slice(0, 3).map((x: string) => <span key={x}>{t('t_' + x)}</span>)}</div></div></>;
}
function About({ h }: { h: any }) {
  const { t } = useApp();
  return <div className="stack about">{h.bio && <p className="lead">{h.bio}</p>}{!h.photo && <p className="hint">{t('illus')}</p>}
    <div><h3>{t('sheTalks')}</h3><div className="tags">{h.langs.map((l: string) => <span key={l}>{t('l_' + l)}</span>)}</div></div>
    <div><h3>{t('tagsL')}</h3><div className="tags">{h.tags.map((x: string) => <span key={x}>{t('t_' + x)}</span>)}</div></div>
    <div><h3>{t('verified')}</h3><ul className="checks">{[1, 2, 3, 4].map(i => <li key={i}><Icon n="check" size={18} />{t('v' + i)}</li>)}</ul></div>
    <div><h3>{t('rateT')}</h3><ul className="mini">{(['standard', 'priority', ...(h.voiceOk ? ['voice'] : [])] as (keyof typeof PRODUCTS)[]).map(k => <li key={k}><span>{t('k_' + k)}, {t('d_standard', { m: PRODUCTS[k].minutes })}</span><b>₹{PRODUCTS[k].tokens}</b></li>)}</ul></div></div>;
}
