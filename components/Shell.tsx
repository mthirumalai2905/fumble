'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { api, useApp, useData } from '@/lib/client';
import { homeOf } from '@/lib/home';
import { Btn, Empty, Icon, Loading, Mark } from './ui';

export function Status({ status }: { status: string }) {
  const { t, refresh, config } = useApp(), k = status === 'waitlist' ? 'wait' : status === 'underage' ? 'under' : status === 'frozen' ? 'frozen' : 'removed', g = config?.grievance;
  return <main className="flow" style={{ justifyContent: 'center' }}><Empty seed={k} title={t(k + 'T')} body={t((k === 'removed' ? 'frozen' : k) + 'B')}>{k !== 'wait' && g?.email && <a href={'mailto:' + g.email}>{g.name}, {g.email}</a>}<Btn kind="ghost" onClick={async () => { await api('/auth/logout', {}); await refresh(); location.href = '/'; }}>{t('signOut')}</Btn></Empty></main>;
}
export function Bars() { const { up, config, t, me } = useApp(); return <>{config?.mode === 'staging' && <div className="bar">{t('staging')}</div>}{!up && me?.user && <div className="bar off" role="alert">{t('offlineN')}</div>}</>; }

export function Shell({ children }: { children: ReactNode }) {
  const { me, t, count } = useApp(), path = usePathname(), router = useRouter(), role = me?.user?.role, status = me?.user?.status;
  const hostPages = ['/host', '/earnings', '/profile'], wrong = !!me && (!me.user || status === 'new' || role === 'admin' || (role === 'host' ? ['/find', '/wallet', '/me'].includes(path) : hostPages.includes(path)));
  useEffect(() => { if (wrong) router.replace(homeOf(me)); }, [wrong]);
  const [reqs] = useData<any[]>(role === 'host' && status === 'active' ? '/requests' : null, ['request', 'requests', 'extend_ask']);
  if (!me || wrong) return <Loading />;
  if (status !== 'active') return <Status status={status} />;
  const nav = role === 'host' ? [['/host', 'bell', 'n_home'], ['/chats', 'chat', 'n_chats'], ['/earnings', 'rupee', 'n_earn'], ['/profile', 'me', 'n_profile']] : [['/find', 'find', 'n_find'], ['/chats', 'chat', 'n_chats'], ['/wallet', 'wallet', 'n_wallet'], ['/me', 'me', 'n_me']];
  const n = reqs?.filter(r => !r.ext).length ?? 0;
  return <><Bars /><div className="shell"><header className="top"><Link href={homeOf(me)}><Mark /></Link>
    {role === 'user' ? <div className="row"><span className="row small" style={{ gap: 7 }}><i className={count ? 'dot' : 'dot off'} /><span className="num">{count ?? 0}</span> {t('online')}</span><Link className="bal num" href="/wallet" aria-label={`${me.balance} ${t('balL')}`}><i className="coin" />{me.balance}</Link></div> : null}</header>
    {me.liveSession && <Link className="resume" href={'/chat/' + me.liveSession}>{t('resume')}<Icon n="chat" /></Link>}
    <main>{children}</main></div>
    <nav className="nav">{nav.map(([h, i, l]) => <Link key={h} href={h} aria-current={path === h ? 'page' : undefined}><Icon n={i} />{t(l)}{h === '/host' && n > 0 && <span className="badge">{n}</span>}</Link>)}</nav></>;
}
