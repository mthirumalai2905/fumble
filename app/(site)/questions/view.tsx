'use client';
import { useState } from 'react';
import { AskUs } from '@/components/Scenes';
import { Faq, Finale, Head } from '@/components/Site';
import { Icon } from '@/components/ui';
import { useApp } from '@/lib/client';
type QA = readonly [string, string];
const QUICK: QA[] = [['q1', 'how2b'], ['q2', 'q2b'], ['q3', 'r2'], ['q4', 'q4b'], ['w_q2', 'w_a2']];
const GROUPS: [string, string, QA[]][] = [
  ['w_g1', 'chat', [['q3', 'r2'], ['w_q2', 'w_a2'], ['w_q1', 'w_a1'], ['w_q3', 'w_a3']]],
  ['w_g2', 'wallet', [['q1', 'how2b'], ['w_q4', 'w_a4'], ['q5', 'q5b'], ['w_q5', 'w_a5']]],
  ['w_g3', 'shield', [['q2', 'q2b'], ['q4', 'q4b'], ['q7', 'q7b'], ['q8', 'q8b'], ['w_q6', 'w_a6']]],
  ['w_g4', 'me', [['q6', 'q6b'], ['w_q7', 'w_a7'], ['w_q8', 'w_a8']]],
];
export default function Questions() {
  const { t } = useApp(), [s, set] = useState(''), hit = (x: QA) => (t(x[0]) + ' ' + t(x[1])).toLowerCase().includes(s.trim().toLowerCase()), found = GROUPS.map(([g, n, q]) => [g, n, q.filter(hit)] as const).filter(x => x[2].length);
  return <><Head title={t('w_qH')} sub={t('w_qS')} /><AskUs items={QUICK} />
    <div className="qfind lp-sec"><Icon n="find" /><input type="search" value={s} onChange={e => set(e.target.value)} placeholder={t('w_qFind')} aria-label={t('w_qFind')} /></div>
    {found.map(([g, n, q]) => <section key={g} className="qgroup"><h2><Icon n={n} size={30} />{t(g)}</h2><Faq items={q} name={g} first={false} /></section>)}{!found.length && <p className="sub" role="status">{t('w_qNone')}</p>}
    <Finale line="w_endQ" who={[2, 6, 14]} /></>;
}
