'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { api, useApp } from '@/lib/client';
import { PRODUCTS, type Kind } from '@/shared/pricing';
import { Btn, Icon, Sheet } from './ui';

export function AskSheet({ host, onClose, onSent }: { host: any; onClose: () => void; onSent?: () => void }) {
  const { t, me, refresh, toast } = useApp(), [kind, setKind] = useState<Kind>('standard'), [intro, setIntro] = useState(''), [voice, setVoice] = useState<Blob | null>(null);
  useEffect(() => { if (host) { setKind(me?.user?.prefs?.mode === 'voice' && host.voiceOk ? 'voice' : 'standard'); setIntro(''); setVoice(null); } }, [host?.id]);
  const p = PRODUCTS[kind], short = p.tokens - (me?.balance ?? 0);
  return <Sheet open={!!host} onClose={onClose} title={host ? t('reqT', { n: host.alias }) : ''}>
    <div className="prod">{(['standard', 'priority', 'voice'] as Kind[]).map(k => <button key={k} aria-pressed={k === kind} disabled={k === 'voice' && !host?.voiceOk} onClick={() => setKind(k)}><b>{t('k_' + k)}</b><span>{t('d_' + k, { m: PRODUCTS[k].minutes })}</span><strong className="num">{PRODUCTS[k].tokens}</strong></button>)}</div>
    <label className="f">{t('introL')}<input value={intro} maxLength={140} onChange={e => setIntro(e.target.value)} /></label>
    {kind === 'priority' && <Recorder value={voice} onChange={setVoice} />}
    {short > 0 ? <><p>{t('need', { n: short })}</p><Link className="btn main" href="/wallet">{t('buy')}</Link></> : <>
      <Btn onClick={async () => { const voiceId = kind === 'priority' && voice ? (await api('/files?kind=intro', voice)).id : undefined; await api('/requests', { hostId: host.id, kind, intro: intro.trim() || undefined, voiceId }); toast(t('asked', { n: host.alias })); await refresh(); onSent?.(); onClose(); }}>{t('reqSend', { n: p.tokens })}</Btn>
      <p className="hint">{t('reqNote')}</p></>}
  </Sheet>;
}
function Recorder({ value, onChange }: { value: Blob | null; onChange: (b: Blob | null) => void }) {
  const { t, toast } = useApp(), rec = useRef<MediaRecorder | null>(null), [left, setLeft] = useState(0), [url, setUrl] = useState('');
  useEffect(() => { if (!value) return setUrl(''); const u = URL.createObjectURL(value); setUrl(u); return () => URL.revokeObjectURL(u); }, [value]);
  useEffect(() => { if (left <= 0) return; const i = setTimeout(() => { if (left === 1) rec.current?.stop(); setLeft(left - 1); }, 1000); return () => clearTimeout(i); }, [left]);
  useEffect(() => () => { if (rec.current?.state === 'recording') rec.current.stop(); }, []);
  const start = async () => {
    let s: MediaStream; try { s = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return toast(t('micNo'), true); }
    const r = rec.current = new MediaRecorder(s, { audioBitsPerSecond: 32000 }), parts: Blob[] = [];
    r.ondataavailable = e => parts.push(e.data); r.onstop = () => { s.getTracks().forEach(x => x.stop()); setLeft(0); onChange(new Blob(parts, { type: r.mimeType })); }; r.start(); setLeft(20);
  };
  return <div className="stack" style={{ gap: 10 }}>{url && <audio controls src={url} style={{ width: '100%' }} />}{left > 0 ? <Btn kind="danger" onClick={() => rec.current?.stop()}>{t('recStop', { n: left })}</Btn> : <Btn kind="soft" onClick={start}><Icon n="mic" />{t(url ? 'recAgain' : 'recL')}</Btn>}</div>;
}
