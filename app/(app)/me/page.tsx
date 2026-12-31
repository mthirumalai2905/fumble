'use client';
import { Account } from '@/components/Account';
import { Face } from '@/components/Portrait';
import { useApp } from '@/lib/client';
export default function Me() {
  const { me, t } = useApp(), p = me.user.prefs;
  return <><div className="row" style={{ margin: '14px 0 20px', gap: 18 }}><Face id={me.user.id} name={me.user.alias} className="xl" /><div><h1 style={{ fontSize: '1.7rem' }}>{me.user.alias}</h1><p className="mute">{p.langs?.map((l: string) => t('l_' + l)).join(', ')}</p></div></div>
    <div className="tags">{p.tags?.map((x: string) => <span key={x}>{t('t_' + x)}</span>)}{p.style && <span>{t('s_' + p.style)}</span>}</div><Account /></>;
}
