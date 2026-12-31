'use client';
import { useEffect, useRef, useState } from 'react';
import { api, useApp } from '@/lib/client';
import { LANGS, TAGS } from '@/shared/pricing';
import { Face } from './Portrait';
import { Btn, Chips, Icon } from './ui';

export function Selfie({ onDone }: { onDone: () => any }) {
  const { t, toast } = useApp(), v = useRef<HTMLVideoElement>(null), st = useRef<MediaStream | null>(null), [on, setOn] = useState(false), [ready, setReady] = useState(false), [shot, setShot] = useState<{ b: Blob; u: string } | null>(null);
  const stop = () => { st.current?.getTracks().forEach(x => x.stop()); st.current = null; setOn(false); };
  useEffect(() => () => { st.current?.getTracks().forEach(x => x.stop()); }, []);
  useEffect(() => { if (on && v.current) v.current.srcObject = st.current; }, [on]);
  const open = async () => { setShot(null); try { st.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 960 } }); setReady(false); setOn(true); } catch { toast(t('camNo'), true); } };
  const snap = () => new Promise<void>(ok => { const c = document.createElement('canvas'), e = v.current!; c.width = e.videoWidth; c.height = e.videoHeight; c.getContext('2d')!.drawImage(e, 0, 0); c.toBlob(b => { if (b) setShot({ b, u: URL.createObjectURL(b) }); stop(); ok(); }, 'image/jpeg', 0.9); });
  return <div className="stack" style={{ gap: 12 }}>{on && <video ref={v} className="cam mir" autoPlay playsInline muted onPlaying={() => setReady(true)} />}{shot && <img className="cam mir" src={shot.u} alt="" />}
    <div className="row" style={{ flexWrap: 'wrap' }}>{on ? <Btn disabled={!ready} onClick={snap}>{t('a_snap')}</Btn> : shot ? <><Btn onClick={async () => { const f = await api('/files?kind=selfie', shot.b); await api('/host/selfie', { fileId: f.id }); await onDone(); setShot(null); }}><Icon n="check" />{t('send')}</Btn><Btn kind="ghost" onClick={open}>{t('a_retake')}</Btn></> : <Btn kind="soft" onClick={open}>{t('a_cam')}</Btn>}</div></div>;
}
export function ProfileForm({ onSaved }: { onSaved?: () => void }) {
  const { t, me, refresh, toast, fail } = useApp(), h = me.host, [f, set] = useState({ alias: me.user.alias, bio: h.bio, tags: h.tags as any[], langs: h.langs as any[], voiceOk: h.voiceOk }), up = (x: Partial<typeof f>) => set(v => ({ ...v, ...x }));
  const photo = async (file?: File) => { if (!file) return; try { const r = await api('/files?kind=photo', file); await api('/host/photo', { fileId: r.id }); await refresh(); } catch (e) { fail(e); } };
  return <div className="stack" style={{ gap: 20 }}>
    <div className="row" style={{ alignItems: 'flex-start' }}><Face id={me.user.id} photo={h.photoPending ?? h.photo} className="pf" /><div className="stack" style={{ gap: 8 }}><b>{t('photoL')}</b><p className="hint">{t('photoB')}</p><div className="row" style={{ flexWrap: 'wrap' }}><label className="btn soft">{t('photoAdd')}<input type="file" accept="image/*" hidden onChange={e => { photo(e.target.files?.[0]); e.target.value = ''; }} /></label>{(h.photo || h.photoPending) && <Btn kind="ghost" onClick={async () => { await api('/host/photo', { fileId: null }); await refresh(); }}>{t('photoDel')}</Btn>}</div></div></div>
    <p className="hint">{t('photoWarn')}</p>
    <label className="f">{t('aliasL')}<input value={f.alias} maxLength={20} onChange={e => up({ alias: e.target.value })} /><small>{t('aliasH')}</small></label>
    <label className="f">{t('bioL')}<textarea value={f.bio} maxLength={160} onChange={e => up({ bio: e.target.value })} /><small>{t('bioH')}</small></label>
    <div className="stack" style={{ gap: 8 }}><b>{t('langsL')}</b><Chips label={t('langsL')} all={LANGS} prefix="l_" value={f.langs} onChange={langs => up({ langs })} /></div>
    <div className="stack" style={{ gap: 8 }}><b>{t('tagsL')}</b><Chips label={t('tagsL')} all={TAGS} prefix="t_" max={5} value={f.tags} onChange={tags => up({ tags })} /></div>
    <label className="tick"><input type="checkbox" checked={f.voiceOk} onChange={e => up({ voiceOk: e.target.checked })} />{t('voiceOkL')}</label>
    <Btn disabled={!f.tags.length || !f.langs.length || f.alias.trim().length < 2} onClick={async () => { await api('/host/profile', f); await refresh(); toast(t('savedOk')); onSaved?.(); }}>{t('saveP')}</Btn></div>;
}
export function Apply() {
  const { t, me, refresh } = useApp(), h = me.host, c = h.checks, [prof, setProf] = useState(!!h.bio), [acc, setAcc] = useState(''), [ifsc, setIfsc] = useState(''), [yes, setYes] = useState(false);
  const Step = ({ n, k, ok, children }: any) => <section className={ok ? 'step ok' : 'step'}><header><span>{ok ? <Icon n="check" size={18} /> : n}</span><h2>{t(k)}</h2></header>{children}</section>;
  const all = prof && c.id === 'passed' && c.selfie === 'pending' && c.call !== 'none' && c.bank === 'passed';
  return <><h1 className="title">{t('applyT')}</h1><p className="mute" style={{ marginBottom: 18 }}>{t('applyB')}</p>{h.status === 'rejected' && <div className="panel" style={{ marginBottom: 16 }}><h3>{t('a_no')}</h3><p>{h.note}</p></div>}
    {Step({ n: 1, k: 'a_prof', ok: prof, children: prof ? <button className="link" onClick={() => setProf(false)}>{me.user.alias}</button> : <ProfileForm onSaved={() => setProf(true)} /> })}
    {Step({ n: 2, k: 'a_id', ok: c.id === 'passed', children: c.id !== 'passed' && <div className="stack"><p className="mute">{t('a_idB')}</p><Btn onClick={async () => { await api('/host/kyc', { consent: true }); await refresh(); }}>{t('a_idGo')}</Btn></div> })}
    {Step({ n: 3, k: 'a_selfie', ok: c.selfie === 'pending', children: c.selfie !== 'pending' && <div className="stack"><p className="mute">{t('a_selfieB')}</p><Selfie onDone={refresh} /></div> })}
    {Step({ n: 4, k: 'a_call', ok: c.call !== 'none', children: <div className="stack"><p className="mute">{t('a_callB')}</p><div className="chips">{(['morning', 'afternoon', 'evening'] as const).map(s => <button key={s} className="chip" aria-pressed={h.slot === s} onClick={async () => { await api('/host/slot', { slot: s }); await refresh(); }}>{t(s)}</button>)}</div></div> })}
    {Step({ n: 5, k: 'a_bank', ok: c.bank === 'passed', children: c.bank === 'passed' ? <p>••{h.bankLast4}</p> : <div className="stack"><p className="mute">{t('a_bankB')}</p><label className="f">{t('acc')}<input inputMode="numeric" autoComplete="off" value={acc} maxLength={18} onChange={e => setAcc(e.target.value.replace(/\D/g, ''))} /></label><label className="f">{t('ifsc')}<input value={ifsc} autoComplete="off" maxLength={11} onChange={e => setIfsc(e.target.value.toUpperCase())} /></label><Btn disabled={acc.length < 9 || ifsc.length !== 11 || c.id !== 'passed'} onClick={async () => { await api('/host/bank', { account: acc, ifsc }); await refresh(); }}>{t('a_bankGo')}</Btn></div> })}
    <section className="step stack"><label className="tick"><input type="checkbox" checked={yes} onChange={e => setYes(e.target.checked)} />{t('a_contract')}</label><Btn disabled={!all || !yes} onClick={async () => { await api('/host/submit', { contract: true }); await refresh(); scrollTo(0, 0); }}>{t('a_send')}</Btn></section></>;
}
