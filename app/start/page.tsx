'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Btn, Chips, Icon, LangPick, Loading, Mark } from '@/components/ui';
import { Status } from '@/components/Shell';
import { api, useApp } from '@/lib/client';
import { homeOf } from '@/lib/home';
import { LANGS, STYLES, TAGS } from '@/shared/pricing';

export default function Start() {
  const { t, me, lang, refresh, config } = useApp(), router = useRouter();
  const [step, setStep] = useState<'phone' | 'code' | 'who' | 'about' | 'terms'>('phone'), [phone, setPhone] = useState(''), [code, setCode] = useState(''), [hint, setHint] = useState('');
  const [f, setF] = useState({ as: '' as '' | 'user' | 'host', alias: '', born: '', langs: [] as any[], tags: [] as any[], mode: ['both'] as any[], style: ['light'] as any[] }), [ok, setOk] = useState(false);
  const set = (x: Partial<typeof f>) => setF(v => ({ ...v, ...x })), status = me?.user?.status;
  useEffect(() => {
    if (!me) return;
    if (status === 'new') { const as = new URLSearchParams(location.search).get('as'); if (as === 'host') { set({ as }); setStep('about'); } else setStep('who'); }
    else if (status === 'active') router.replace(homeOf(me));
  }, [status, !!me]);
  if (!me || status === 'active') return <Loading />;
  if (status && status !== 'new') return <Status status={status} />;
  const digits = phone.replace(/\D/g, '');
  return <main className="flow">
    <div className="row between"><Link href="/" style={{ textDecoration: 'none' }}><Mark /></Link><LangPick /></div>
    {step === 'phone' && <><form className="stack" onSubmit={e => e.preventDefault()}><h1>{t('phoneT')}</h1><p className="mute">{t('phoneSub')}</p>
      <div className="row"><b>+91</b><input aria-label={t('phoneT')} inputMode="numeric" autoComplete="tel-national" value={phone} maxLength={14} onChange={e => setPhone(e.target.value)} autoFocus /></div>
      <Btn type="submit" disabled={digits.length < 10} onClick={async () => { const r = await api('/auth/otp', { phone }); setHint(r.stagingCode ?? ''); setCode(''); setStep('code'); }}>{t('sendCode')}</Btn></form>
      {config?.mode === 'staging' && <section className="panel stack" style={{ marginTop: 'auto' }}><div><h3>Try the test version</h3><p className="mute small">One tap, no phone number. Open the man and the host in two different browsers to talk to yourself.</p></div>
        <div className="chips">{([['user', 'As a man'], ['host', 'As a host'], ['admin', 'As the operator']] as const).map(([as, n]) => <Btn key={as} kind="soft" onClick={async () => { await api('/auth/demo', { as }); await refresh(); }}>{n}</Btn>)}</div></section>}</>}
    {step === 'code' && <form className="stack" onSubmit={e => e.preventDefault()}><h1>{t('codeT')}</h1><p className="mute">{t('sentTo', { p: '+91 ' + digits.slice(-10) })}</p>
      <input className="code" aria-label={t('codeT')} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} autoFocus />
      {hint && <p className="small mute">Test version, no SMS sent. Your code is <b className="num">{hint}</b>.</p>}
      <Btn type="submit" disabled={code.length < 6} onClick={async () => { await api('/auth/verify', { phone, code, lang }); await refresh(); }}>{t('cont')}</Btn><Btn kind="ghost" onClick={() => setStep('phone')}>{t('back')}</Btn></form>}
    {step === 'who' && <div className="stack"><h1>{t('whoT')}</h1>{(['User', 'Host'] as const).map(w => <button key={w} className="pick" onClick={() => { set({ as: w.toLowerCase() as any }); setStep('about'); }}><b>{t('who' + w)}</b><span>{t(`who${w}B`)}</span></button>)}</div>}
    {step === 'about' && <div className="stack" style={{ gap: 24 }}>
      <label className="f">{t('aliasL')}<input value={f.alias} maxLength={20} autoComplete="off" onChange={e => set({ alias: e.target.value })} /><small>{t('aliasH')}</small></label>
      <label className="f">{t('bornL')}<input type="date" value={f.born} max={new Date().toISOString().slice(0, 10)} onChange={e => set({ born: e.target.value })} /><small>{t('bornH')}</small></label>
      <div className="stack" style={{ gap: 8 }}><b>{t('langsL')}</b><Chips label={t('langsL')} all={LANGS} prefix="l_" value={f.langs} onChange={langs => set({ langs })} /></div>
      <div className="stack" style={{ gap: 8 }}><b>{t('tagsL')}</b><Chips label={t('tagsL')} all={TAGS} prefix="t_" max={5} value={f.tags} onChange={tags => set({ tags })} /></div>
      {f.as === 'user' && <><div className="stack" style={{ gap: 8 }}><b>{t('modeL')}</b><Chips one label={t('modeL')} all={['text', 'voice', 'both'] as const} prefix="m_" value={f.mode} onChange={mode => set({ mode })} /></div>
        <div className="stack" style={{ gap: 8 }}><b>{t('styleL')}</b><Chips one label={t('styleL')} all={STYLES} prefix="s_" value={f.style} onChange={style => set({ style })} /></div></>}
      <Btn disabled={f.alias.trim().length < 2 || !f.born || !f.langs.length || !f.tags.length} onClick={() => { setStep('terms'); scrollTo(0, 0); }}>{t('cont')}</Btn><Btn kind="ghost" onClick={() => setStep('who')}>{t('back')}</Btn></div>}
    {step === 'terms' && <div className="stack"><h1>{t('beforeT')}</h1><dl className="facts" style={{ margin: 0 }}>
      <div><dt>{t('b_price')}</dt><dd>{t('b_priceB')}</dd></div><div><dt>{t('b_refund')}</dt><dd>{t('b_refundB')}</dd></div><div><dt>{t('b_conduct')}</dt><dd>{t('r1')} {t('r2')}</dd></div><div><dt>{t('b_verified')}</dt><dd>{t('b_verifiedB')}</dd></div><div><dt>{t('b_complain')}</dt><dd>{t('b_complainB')}</dd></div></dl>
      <Link href="/legal/terms" target="_blank">{t('fullTerms')}</Link>
      <label className="tick"><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} />{t('agree')}</label>
      <Btn disabled={!ok} onClick={async () => { try { await api('/me/profile', { as: f.as, alias: f.alias, lang, born: f.born, terms: true, prefs: { langs: f.langs, tags: f.tags, mode: f.mode[0], ...(f.as === 'user' ? { style: f.style[0] } : {}) } }); } finally { await refresh(); } }}><Icon n="check" />{t('finish')}</Btn><Btn kind="ghost" onClick={() => setStep('about')}>{t('back')}</Btn></div>}
  </main>;
}
