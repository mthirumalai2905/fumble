'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Face } from '@/components/Portrait';
import { Bars } from '@/components/Shell';
import { Btn, Icon, Loading, mmss, Sheet, useNow } from '@/components/ui';
import { api, chime, uid, useApp, useData, useLive } from '@/lib/client';
import { useVoice } from '@/lib/voice';
import { PRODUCTS, REPORTS, ROSE } from '@/shared/pricing';

export default function Chat() {
  const { id } = useParams<{ id: string }>(), { t, me, send, fail, toast, refresh } = useApp(), router = useRouter();
  const [s, load, setS] = useData<any>(me?.user ? '/sessions/' + id : null, []), [text, setText] = useState(''), [typing, setTyping] = useState(0), [sheet, setSheet] = useState<'' | 'end' | 'menu' | 'report' | 'block' | 'rose' | 'extend'>(''), [cat, setCat] = useState(''), [det, setDet] = useState('');
  const [yes, setYes] = useState(false);
  useEffect(() => { if (location.search !== '?yes') return; history.replaceState(null, '', location.pathname); setYes(true); }, []);
  useEffect(() => { if (!yes || !s) return; const i = setTimeout(() => setYes(false), 2200); return () => clearTimeout(i); }, [yes, !!s]);
  const skew = useRef(0), box = useRef<HTMLDivElement>(null), lastType = useRef(0), now = useNow(500, skew.current), voice = useVoice(id, !!s?.isHost, s?.ice ?? null);
  useEffect(() => { if (s?.now) skew.current = +new Date(s.now) - Date.now(); }, [s?.now]);
  useEffect(() => { if (me && !me.user) router.replace('/start'); }, [me, router]);
  const status = s?.status, isText = s?.mode === 'text';
  useEffect(() => { if (isText && status !== 'ended') send({ t: 'join', sid: id }); }, [isText, id, status === 'ended']);
  useEffect(() => { if (status === 'ended') voice.stop(); }, [status]);
  useEffect(() => { const b = box.current; if (b) b.scrollTop = b.scrollHeight; }, [s?.messages?.length, typing > now, status]);
  useLive(e => {
    if (e.t === 'up' && isText && status !== 'ended') send({ t: 'join', sid: id });
    if (e.t === 'session' && e.id === id) load();
    if ((e.t === 'extend_ask' && e.sid === id) || (e.t === 'request_closed' && e.ext)) { if (e.t === 'extend_ask') chime(); load(); }
    if (e.t === 'typing' && e.sid === id) setTyping(Date.now() + skew.current + 3500);
    if (e.t === 'message' && e.sid === id) { if (e.m.from !== me.user.id) setTyping(0); setS((x: any) => !x ? x : { ...x, messages: x.messages.some((m: any) => m.id === e.m.id) ? x.messages.map((m: any) => m.id === e.m.id ? e.m : m) : [...x.messages, e.m] }); }
  });
  if (!s || !me?.user) return <Loading />;
  const mine = me.user.id, left = s.endsAt ? +new Date(s.endsAt) - now : 0, home = s.isHost ? '/host' : '/find', extKind = s.mode === 'voice' ? 'voice' : 'standard', ext = PRODUCTS[extKind];
  const say = async () => {
    const body = text.trim(); if (!body) return; const mid = uid(); setText('');
    setS((x: any) => ({ ...x, messages: [...x.messages, { id: mid, from: mine, kind: 'text', text: body, flag: null, at: new Date() }] }));
    try { await api(`/sessions/${id}/messages`, { text: body, id: mid }); } catch (e) { setS((x: any) => ({ ...x, messages: x.messages.filter((m: any) => m.id !== mid) })); setText(body); fail(e); }
  };
  const doEnd = async () => { await api(`/sessions/${id}/end`, {}); setSheet(''); await load(); await refresh(); };
  const list = <>{s.intro && <div className={s.isHost ? 'm' : 'm mine'}>{s.intro}</div>}{s.introVoice && <audio controls src={s.introVoice} style={{ alignSelf: s.isHost ? 'flex-start' : 'flex-end' }} />}
    {s.messages.map((m: any, i: number) => m.kind === 'rose' ? <div key={m.id} className="note rose"><Icon n="rose" size={20} />{m.from === mine ? me.user.alias : s.alias} {t('roseSent')}</div> : <div key={m.id} style={{ display: 'contents' }}><div className={m.from === mine ? 'm mine' : 'm'}>{m.text}</div>{m.flag && !s.messages.slice(i + 1).some((x: any) => x.flag) && <div className="note warn">{t('flagged')}</div>}</div>)}</>;
  return <>{yes && !s.isHost && <button className="said" onClick={() => setYes(false)}><span className="said-ring"><Face id={s.peerId} photo={s.photo} /></span><b>{t('saidYes', { n: s.alias })}</b></button>}<div className="chat"><Bars />
    <header className="chead"><Link className="btn icon" href={status === 'ended' ? '/chats' : home} aria-label={t('back')}><Icon n="back" /></Link><Face id={s.peerId} photo={s.photo} name={s.isHost ? s.alias : undefined} className="s" /><div className="grow"><b>{s.alias}</b><span className="small mute">{t('k_' + s.kind)}</span></div>
      {status === 'active' && <div className={left < 60e3 ? 'time low' : 'time'}>{mmss(left)}<small>{t('left')}</small></div>}<Btn kind="icon" label={t('report')} onClick={() => setSheet('menu')}><Icon n="more" /></Btn>{status !== 'ended' && isText && <Btn kind="soft" onClick={() => setSheet('end')}>{t('end')}</Btn>}</header>

    {status === 'ended' ? <div className="msgs" ref={box}>{list}<div className="stack" style={{ padding: '22px 0', width: '100%' }}><h2 style={{ textAlign: 'center' }}>{t('overT')}</h2>
      <div className="receipt">{s.isHost ? <div><span>{t('o_earn')}</span><b>₹{s.pay}</b></div> : <><div><span>{t('o_paid')}</span><b>{s.charged}</b></div><div><span>{t('o_back')}</span><b>{s.refunded ? s.tokens : s.tokens - s.charged}</b></div></>}</div>
      {!s.isHost && !s.refunded && s.charged < s.tokens && <p className="note" style={{ margin: 'auto' }}>{t(!s.startedAt ? 'o_noshow' : s.charged === 0 ? 'o_none' : 'o_early')}</p>}
      <div className="stack" style={{ maxWidth: 420, margin: 'auto', width: '100%', gap: 10 }}><Link className="btn main" href={home}>{t(s.isHost ? 'toReqs' : 'findMore')}</Link>{!s.isHost && <Btn kind="ghost" onClick={async () => { await api('/favs/' + s.peerId, { on: !s.fav }); await load(); }}><Icon n="heart" />{t(s.fav ? 'saved' : 'save')} {s.alias}</Btn>}{!s.isHost && s.charged > 0 && !s.refunded && <button className="link" onClick={() => { setCat('refund'); setSheet('report'); }}>{t('askRefund')}</button>}</div></div></div>

    : s.mode === 'voice' ? <div className="voice"><div className="orb" style={{ transform: `scale(${1 + Math.min(0.12, voice.level * 0.08)})` }}><Face id={s.peerId} photo={s.photo} name={s.isHost ? s.alias : undefined} /></div>
      {voice.state === 'idle' ? <><h1>{t('micT', { n: s.alias })}</h1><p className="mute" style={{ maxWidth: '30em' }}>{t('micB')}</p>{status === 'connecting' && <p className="small num">{mmss(+new Date(s.connectBy) - now)}</p>}<Btn onClick={async () => { try { await voice.join(); } catch { toast(t('micNo'), true); } }}><Icon n="mic" />{t('micJoin')}</Btn><button className="link" onClick={() => setSheet('end')}>{t('end')}</button></>
        : <><h1>{s.alias}</h1>{status === 'connecting' ? <div><p>{t('joinWait', { n: s.alias })} <span className="num">{mmss(+new Date(s.connectBy) - now)}</span></p><p className="mute small">{t('joinWaitB')}</p></div> : <p className={voice.state === 'on' ? 'pos' : 'mute'}>{s.demo && !s.isHost ? t('vDemo') : t(voice.state === 'on' ? 'vOn' : 'vConn')}</p>}
          <div className="vbtns"><Btn kind="icon" label={t(voice.muted ? 'unmute' : 'mute')} onClick={voice.toggle}><Icon n={voice.muted ? 'micoff' : 'mic'} size={28} /></Btn><Btn kind="icon" className="end" label={t('end')} onClick={() => setSheet('end')}><Icon n="x" size={28} /></Btn></div></>}</div>
    : <div className="msgs" ref={box} role="log" aria-live="polite">{list}{status === 'connecting' && <div className="note"><p>{t('joinWait', { n: s.alias })} <span className="num">{mmss(+new Date(s.connectBy) - now)}</span></p><p>{t('joinWaitB')}</p></div>}{typing > now && <div className="note" style={{ alignSelf: 'flex-start' }}>{s.alias} {t(s.isHost ? 'typingM' : 'typing')}</div>}</div>}

    {status === 'active' && s.ext && s.isHost && <div className="offer"><span>{t('extHost', { m: s.ext.minutes, n: s.ext.pay })}</span><div className="row"><Btn kind="ghost" className="grow" onClick={async () => { await api(`/requests/${s.ext.id}/decline`, {}); await load(); }}>{t('decline')}</Btn><Btn className="grow" onClick={async () => { await api(`/requests/${s.ext.id}/accept`, {}); await load(); }}>{t('accept')}</Btn></div></div>}
    {status === 'active' && !s.isHost && <div className="tools" style={s.mode === 'voice' ? { justifyContent: 'center', paddingBottom: 24 } : undefined}><Btn kind="soft" onClick={() => setSheet('rose')}><Icon n="rose" size={19} />{t('k_rose')} · {ROSE}</Btn><Btn kind="soft" disabled={!!s.ext} onClick={() => setSheet('extend')}><Icon n="plus" size={19} />{s.ext ? t('extWait') : t('extend', { m: ext.minutes })}</Btn></div>}
    {status !== 'ended' && isText && <form className="comp" onSubmit={e => { e.preventDefault(); say(); }}><textarea aria-label={t('typeMsg')} placeholder={t('typeMsg')} disabled={status !== 'active'} value={text} maxLength={600} rows={1} onChange={e => { setText(e.target.value); if (Date.now() - lastType.current > 2500) { lastType.current = Date.now(); send({ t: 'typing', sid: id }); } }} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); say(); } }} /><button className="btn main" aria-label={t('send')} disabled={status !== 'active' || !text.trim()}><Icon n="send" /></button></form>}
  </div>
    <Sheet open={sheet === 'end'} onClose={() => setSheet('')} title={t('endQ')}><p>{status === 'connecting' ? t('o_noshow') : s.isHost ? t('endHost') : t('endUser', { n: s.tokens })}</p><Btn onClick={() => setSheet('')}>{t('stay')}</Btn><Btn kind="danger" onClick={doEnd}>{t('end')}</Btn></Sheet>
    <Sheet open={sheet === 'rose'} onClose={() => setSheet('')} title={t('roseQ', { n: ROSE })}><p className="mute">{t('d_rose')}</p><Btn onClick={async () => { await api(`/sessions/${id}/rose`, { key: uid() }); setSheet(''); }}><Icon n="rose" />{t('send')}</Btn></Sheet>
    <Sheet open={sheet === 'extend'} onClose={() => setSheet('')} title={t('extQ', { m: ext.minutes })}><p className="mute">{t('extB', { n: ext.tokens })}</p><Btn onClick={async () => { await api(`/sessions/${id}/extend`, {}); setSheet(''); await load(); await refresh(); }}>{t('send')}</Btn></Sheet>
    <Sheet open={sheet === 'menu'} onClose={() => setSheet('')} title={s.alias}><Btn kind="soft" onClick={() => { setCat(''); setSheet('report'); }}><Icon n="flag" />{t('report')}</Btn><Btn kind="ghost" onClick={() => setSheet('block')}><Icon n="shield" />{t('block')}</Btn></Sheet>
    <Sheet open={sheet === 'block'} onClose={() => setSheet('')} title={t('blockQ', { n: s.alias })}><p>{t('blockB')}</p><Btn kind="danger" onClick={async () => { await api('/blocks/' + s.peerId, {}); await refresh(); router.push(home); }}>{t('block')}</Btn></Sheet>
    <Sheet open={sheet === 'report'} onClose={() => setSheet('')} title={t('repT')}><div className="prod">{Object.keys(REPORTS).filter(k => k !== 'refund' || (!s.isHost && s.charged > 0)).map(k => <button key={k} aria-pressed={cat === k} onClick={() => setCat(k)}><b>{t('c_' + k)}</b></button>)}</div><label className="f">{t('repMore')}<textarea value={det} maxLength={1000} onChange={e => setDet(e.target.value)} /></label><Btn disabled={!cat} onClick={async () => { const r = await api('/reports', { sessionId: id, category: cat, details: det || undefined }); setSheet(''); setDet(''); toast(t('repOk', { n: r.hours })); await load(); }}>{t('repSend')}</Btn></Sheet>
  </>;
}
