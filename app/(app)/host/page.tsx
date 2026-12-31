'use client';
import { useRouter } from 'next/navigation';
import { Apply, Selfie } from '@/components/Verify';
import { Btn, Empty, Loading, mmss, useNow } from '@/components/ui';
import { Face } from '@/components/Portrait';
import { api, useApp, useData } from '@/lib/client';
export default function HostHome() {
  const { t, me, refresh } = useApp(), h = me.host, router = useRouter(), now = useNow(), [reqs, reload] = useData<any[]>('/requests', ['request', 'requests']);
  if (!h) return <Loading />;
  if (h.status === 'draft' || h.status === 'rejected') return <Apply />;
  if (h.status === 'submitted') return <Empty seed="review" title={t('a_sent')} body={t('a_sentB')} />;
  if (h.status === 'suspended') return <Empty seed="pause" title={t('suspT')} body={h.note ?? undefined} />;
  const due = new Date(h.recheckDue) < new Date(), live = (reqs ?? []).filter(r => !r.ext && +new Date(r.expiresAt) > now);
  return <><h1 className="title">{me.user.alias}</h1>
    {due || h.recheckPending ? <section className="panel stack" style={{ marginBottom: 14 }}>{h.recheckPending ? <p>{t('recheckW')}</p> : <><div><h2>{t('recheckT')}</h2><p className="mute">{t('recheckB')}</p></div><Selfie onDone={refresh} /></>}</section> : null}
    {!due && <button className="switch" role="switch" aria-checked={h.available} onClick={async () => { await api('/host/available', { on: !h.available }).catch(() => {}); await refresh(); await reload(); }}><i /><span><b>{t(h.available ? 'goOn' : 'goOff')}</b><span className="small">{t(h.available ? 'goOnB' : 'goOffB')}</span></span></button>}
    <div style={{ marginTop: 22 }}>{!reqs ? <Loading /> : live.length ? live.map(r => <article key={r.id} className={r.kind === 'priority' ? 'req pri' : 'req'}>
      <div className="row between" style={{ alignItems: 'flex-start' }}><div className="row"><Face id={r.id} name={r.alias} className="s" /><div><h3>{r.alias}</h3><p className="mute small">{t('k_' + r.kind)}, {t('d_standard', { m: r.minutes })}</p></div></div><div style={{ textAlign: 'right' }}><div className="pay num">₹{r.pay}</div><span className="mute small num">{mmss(+new Date(r.expiresAt) - now)}</span></div></div>
      {r.intro && <p className="quote">{r.intro}</p>}{r.voice && <audio controls preload="none" src={r.voice} aria-label={t('playIntro')} />}
      <div className="tags">{r.met > 0 && <span className="hot">{t('met')}</span>}{r.langs.map((l: string) => <span key={l}>{t('l_' + l)}</span>)}{r.tags.map((x: string) => <span key={x}>{t('t_' + x)}</span>)}</div>
      <div className="row"><Btn kind="ghost" className="grow" onClick={async () => { await api(`/requests/${r.id}/decline`, {}); await reload(); }}>{t('decline')}</Btn><Btn className="grow" onClick={async () => { try { const s = await api(`/requests/${r.id}/accept`, {}); router.push('/chat/' + s.sessionId); } catch (e) { await reload(); throw e; } }}>{t('accept')}</Btn></div></article>)
      : <Empty seed="quiet" title={h.available ? t('noReqs') : t('goOff')} body={h.available ? t('noReqsB') : t('goOffB')} />}</div></>;
}
