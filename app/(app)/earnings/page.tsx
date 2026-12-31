'use client';
import { dayOf, Loading, when } from '@/components/ui';
import { useApp, useData } from '@/lib/client';
export default function Earnings() {
  const { t, lang } = useApp(), [e] = useData<any>('/host/earnings', ['balance', 'session']);
  if (!e) return <Loading />;
  return <><h1 className="title">{t('n_earn')}</h1><div className="figs"><div><span className="mute">{t('dueE')}</span><div className="bigbal num">₹{e.due}</div></div><div><span className="mute">{t('todayE')}</span><b className="num">₹{e.today}</b></div></div>
    {e.last4 && <p className="mute">{t('onD', { d: dayOf(e.next, lang), x: e.last4 })}</p>}
    {!!e.payouts.length && <><h2 className="subt">{t('payoutsT')}</h2><ul className="list">{e.payouts.map((p: any) => <li key={p.id}><div className="grow"><b>₹{p.rupees}</b><span className="mute small">{when(p.paid_at ?? p.created_at, lang)}, ••{p.bank_last4}</span></div><span className={p.status === 'paid' ? 'pos' : 'mute'}>{t('p_' + p.status)}</span></li>)}</ul></>}
    <h2 className="subt">{t('earnT')}</h2>{e.rows.length ? <ul className="list">{e.rows.map((r: any, i: number) => <li key={i}><div className="grow"><b>{r.kind === 'settle' ? `${t('k_' + r.skind)}, ${r.alias ?? '—'}` : r.kind === 'gift' ? `${t('k_rose')}, ${r.alias ?? '—'}` : t('e_' + r.kind)}</b><span className="mute small">{when(r.at, lang)}</span></div><b className={r.rupees > 0 ? 'num pos' : 'num'}>{r.rupees < 0 ? '−' : ''}₹{Math.abs(r.rupees)}</b></li>)}</ul> : <p className="mute">{t('noEarn')}</p>}</>;
}
