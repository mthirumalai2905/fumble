'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Btn, Loading, Sheet, when } from '@/components/ui';
import { api, useApp, useData } from '@/lib/client';
import { MAX_LIMIT } from '@/shared/pricing';
export default function Wallet() {
  const { t, me, lang, refresh, toast } = useApp(), router = useRouter(), [w] = useData<any>('/wallet', ['balance', 'request_closed', 'order']);
  const [edit, setEdit] = useState(false), [lim, setLim] = useState(1000), [brk, setBrk] = useState(0);
  if (!w) return <Loading />;
  const used = Math.max(me.spentToday, w.bought);
  return <><h1 className="title">{t('n_wallet')}</h1>
    <div className="purse"><p>{t('balL')}</p><div className="bigbal num">{me.balance}</div>{me.held > 0 && <p>{t('heldL', { n: me.held })}</p>}</div>
    <h2 className="subt">{t('addT')}</h2>{me.user.breakUntil ? <p>{t('onBreak', { d: when(me.user.breakUntil, lang) })}</p> : <div className="packs">{w.packs.map((p: number) => <Btn key={p} disabled={w.bought + p > me.limit} onClick={async () => { const o = await api('/orders', { pack: p }); if (o.checkoutUrl.startsWith('/')) router.push(o.checkoutUrl); else location.href = o.checkoutUrl; }}>₹{p}</Btn>)}</div>}<p className="hint" style={{ marginTop: 10 }}>{t('rateNote')}</p>
    <section className="panel" style={{ marginTop: 26 }}><div className="row between"><h2>{t('limitT')}</h2><Btn kind="soft" onClick={() => { setLim(me.limit); setEdit(true); }}>{t('limitSet')}</Btn></div><div className="meter" role="img" aria-label={t('limitUse', { a: used, b: me.limit })}><i style={{ width: Math.min(100, me.limit ? used / me.limit * 100 : 100) + '%' }} /></div><p className="small">{t('limitUse', { a: used, b: me.limit })}</p>{me.pendingLimit && <p className="small mute">{t('limitP', { n: me.pendingLimit.value, d: when(me.pendingLimit.at, lang) })}</p>}</section>
    {!me.user.breakUntil && <section className="panel" style={{ marginTop: 12 }}><h2>{t('breakT')}</h2><p className="mute small" style={{ margin: '4px 0 12px' }}>{t('breakB')}</p><div className="chips">{[1, 7, 30].map(n => <button key={n} className="chip" onClick={() => setBrk(n)}>{t('day' + n)}</button>)}</div></section>}
    <h2 className="subt">{t('histT')}</h2>{w.history.length ? <ul className="list">{w.history.map((h: any, i: number) => <li key={i}><div className="grow"><b>{t('h_' + h.kind, { n: h.alias ?? '—' })}</b><span className="mute small">{when(h.at, lang)}</span></div><b className={h.n > 0 ? 'num pos' : 'num'}>{h.n > 0 ? '+' : '−'}{Math.abs(h.n)}</b></li>)}</ul> : <p className="mute">{t('noHist')}</p>}
    <Sheet open={edit} onClose={() => setEdit(false)} title={t('limitT')}><div className="bigbal num">₹{lim}</div><input type="range" aria-label={t('limitT')} min={0} max={MAX_LIMIT} step={100} value={lim} onChange={e => setLim(+e.target.value)} style={{ width: '100%', accentColor: 'var(--yellow)', height: 40 }} /><p className="mute">{t('limitB')}</p><Btn onClick={async () => { await api('/me/limit', { limit: lim }); await refresh(); setEdit(false); toast(t('savedOk')); }}>{t('limitSet')}</Btn></Sheet>
    <Sheet open={!!brk} onClose={() => setBrk(0)} title={`${t('breakT')}: ${brk ? t('day' + brk) : ''}`}><p>{t('breakB')}</p><Btn onClick={async () => { await api('/me/break', { days: brk }); await refresh(); setBrk(0); }}>{t('sure')}</Btn></Sheet></>;
}
