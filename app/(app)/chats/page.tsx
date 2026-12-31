'use client';
import Link from 'next/link';
import { useState } from 'react';
import { AskSheet } from '@/components/Ask';
import { Face } from '@/components/Portrait';
import { Btn, Empty, Loading, mmss, useNow, when } from '@/components/ui';
import { api, useApp, useData } from '@/lib/client';
export default function Chats() {
  const { t, me, lang, refresh } = useApp(), user = me.user.role === 'user', now = useNow();
  const [past] = useData<any[]>('/sessions', ['session']), [reqs, reload] = useData<any[]>(user ? '/requests' : null, ['request_closed', 'accepted']), [favs] = useData<any[]>(user ? '/favs' : null, ['count', 'fav_online']), [ask, setAsk] = useState<any>(null);
  if (!past || (user && (!reqs || !favs))) return <Loading />;
  const done = past.filter(s => s.status === 'ended');
  return <><h1 className="title">{t('n_chats')}</h1>
    {!!reqs?.length && <><h2>{t('reqsT')}</h2><ul className="list">{reqs.slice(0, 6).map(r => <li key={r.id}><Face id={r.hostId} className="s" /><div className="grow"><b>{r.status === 'pending' ? t('waiting', { n: r.alias }) : r.alias}</b><span className="mute small">{r.status === 'pending' ? <span className="num">{mmss(+new Date(r.expiresAt) - now)}</span> : t('x_' + r.status, { n: r.tokens })}</span></div>{r.status === 'pending' && <Btn kind="ghost" onClick={async () => { await api(`/requests/${r.id}/cancel`, {}); await reload(); await refresh(); }}>{t('cancel')}</Btn>}</li>)}</ul></>}
    {!!favs?.length && <><h2 className="subt">{t('favT')}</h2><ul className="list">{favs.map(h => <li key={h.id}><Face id={h.id} photo={h.photo} className="s" /><div className="grow"><b>{h.alias}</b><span className={h.online && !h.busy ? 'small pos' : 'small mute'}>{t(h.busy ? 'inChat' : h.online ? 'online' : 'offline')}</span></div><Btn kind="soft" disabled={!h.online || h.busy} onClick={() => setAsk(h)}>{t('ask')}</Btn></li>)}</ul></>}
    {done.length ? <><h2 className="subt">{t('pastT')}</h2><ul className="list">{done.map(s => <li key={s.id}><Link className="rowl" href={'/chat/' + s.id}><Face id={s.peerId} photo={s.photo} name={s.isHost ? s.alias : undefined} className="s" /><div className="grow"><b>{s.alias}</b><span className="mute small">{t('k_' + s.kind)}, {when(s.createdAt, lang)}</span></div><span className="num small">{s.isHost ? `₹${s.pay ?? 0}` : s.charged ? t('charged', { n: s.charged }) : t('free')}</span></Link></li>)}</ul></> : !reqs?.length && !favs?.length && <Empty seed="chats" title={t('noChats')} body={t('noChatsB')}>{user && <Link className="btn main" href="/find">{t('n_find')}</Link>}</Empty>}
    <AskSheet host={ask} onClose={() => setAsk(null)} onSent={reload} /></>;
}
