'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Bars } from '@/components/Shell';
import { Btn, Icon, Loading, Mark } from '@/components/ui';
import { api, useApp, useData } from '@/lib/client';
/** Sandbox checkout. A real gateway opens its own page here. */
export default function Pay() {
  const { id } = useParams<{ id: string }>(), { t, me } = useApp(), [o, load] = useData<any>(me?.user ? '/orders/' + id : null, ['order']);
  if (!o) return <Loading />;
  const pay = (ok: boolean) => async () => { await api('/sandbox/pay', { orderId: id, ok }); await load(); };
  return <><Bars /><main className="flow"><Mark />{o.status === 'created' ? <div className="stack"><h1>{t('payT', { n: o.paise / 100 })}</h1><p className="mute">{t('payB')}</p><Btn onClick={pay(true)}>{t('payT', { n: o.paise / 100 })}</Btn><Btn kind="ghost" onClick={pay(false)}>{t('payFail')}</Btn><Link href="/wallet" className="btn">{t('cancel')}</Link></div>
    : <div className="stack"><h1 className="row">{o.status === 'paid' && <span className="pos"><Icon n="check" size={34} /></span>}{o.status === 'paid' ? t('payOk', { n: o.tokens }) : t('payBad')}</h1><Link className="btn main" href={o.status === 'paid' ? '/find' : '/wallet'}>{o.status === 'paid' ? t('n_find') : t('toWallet')}</Link>{o.status === 'paid' && <Link className="btn ghost" href="/wallet">{t('toWallet')}</Link>}</div>}</main></>;
}
