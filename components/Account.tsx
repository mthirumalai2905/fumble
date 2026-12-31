'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api, useApp } from '@/lib/client';
import { Btn, LangPick, Sheet } from './ui';
export function Account() {
  const { t, me, toast } = useApp(), [del, setDel] = useState(false), host = me.user.role === 'host';
  return <div className="stack" style={{ marginTop: 28 }}>
    <div className="row between" style={{ flexWrap: 'wrap' }}><b>{t('uiLang')}</b><LangPick /></div>
    <div className="row between"><div><b>{t('alerts')}</b><p className="hint">{t('alertsB')}</p></div><Btn kind="soft" label={t('alerts')} onClick={async () => { if (!('Notification' in window)) return; if (await Notification.requestPermission() === 'granted') toast(t('savedOk')); }}>{t('alerts')}</Btn></div>
    <div className="foot" style={{ padding: '14px 0' }}>{(['terms', 'privacy', 'refunds', 'complain'] as const).map(k => <Link key={k} href={'/legal/' + k}>{t(k)}</Link>)}</div>
    <Btn kind="ghost" onClick={async () => { await api('/auth/logout', {}); location.href = '/'; }}>{t('signOut')}</Btn><button className="link err" onClick={() => setDel(true)}>{t('delT')}</button>
    <Sheet open={del} onClose={() => setDel(false)} title={t('delT')}><p>{t(host ? 'delHost' : 'delB')}</p><Btn kind="danger" onClick={async () => { await api('/me', {}, 'DELETE'); location.href = '/'; }}>{t('delYes')}</Btn></Sheet></div>;
}
