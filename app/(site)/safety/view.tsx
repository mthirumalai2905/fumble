'use client';
import { Bubbles, Duet } from '@/components/Scenes';
import { Finale, Head } from '@/components/Site';
import { Icon } from '@/components/ui';
import { useApp } from '@/lib/client';
import { GUARD } from '@/shared/web';
export default function Safety() {
  const { t, lang } = useApp();
  return <><Head title={t('w_sfH')} sub={t('w_sfS')} />
    <Duet host={16} tone="c"><Bubbles key={lang} lines={GUARD[lang]} /></Duet>
    <section className="lp-sec"><h2>{t('verT')}</h2><p className="sub">{t('verSub')}</p><ol className="gates">{['me', 'find', 'chat', 'rupee'].map((n, i) => <li key={n}><Icon n={n} size={30} /><h3>{t('v' + (i + 1))}</h3><p>{t(`w_v${i + 1}b`)}</p></li>)}</ol></section>
    <section className="lp-sec catch"><h2>{t('w_auT')}</h2><ul>{[1, 2, 3].map(i => <li key={i}><h3>{t('w_au' + i)}</h3><p>{t(`w_au${i}b`)}</p></li>)}</ul><p>{t('w_auN')}</p></section>
    <section className="lp-sec"><h2>{t('hidT')}</h2><dl className="priv">{[['hid1', 'q4b'], ['hid2', 'hid2b'], ['hid3', 'hid3b'], ['hid4', 'hid4b']].map(([a, b]) => <div key={a}><dt>{t(a)}</dt><dd>{t(b)}</dd></div>)}</dl></section>
    <section className="lp-sec split"><h2>{t('w_rpT')}</h2><ol className="rail">{[1, 2, 3].map(i => <li key={i}><h3>{t('w_rp' + i)}</h3><p>{t(`w_rp${i}b`)}</p></li>)}</ol></section>
    <section className="lp-sec duo"><div><h2>{t('stopT')}</h2><p>{t('stopB')}</p></div><div><h2>{t('rulesT')}</h2><ul className="rules">{[1, 2, 3, 4].map(i => <li key={i}>{t('r' + i)}</li>)}</ul></div></section>
    <section className="sos"><h2>{t('w_sos')}</h2>{[['112', 1], ['181', 2], ['1930', 3]].map(([n, i]) => <a key={n} href={'tel:' + n}><strong>{n}</strong>{t('w_sos' + i)}</a>)}</section>
    <Finale line="w_endSafe" who={[5, 16, 23]} /></>;
}
