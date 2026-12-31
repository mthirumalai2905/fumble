'use client';
import Link from 'next/link';
import { Empty } from '@/components/ui';
import { useApp } from '@/lib/client';
export default function NotFound() { const { t } = useApp(); return <main className="flow" style={{ justifyContent: 'center' }}><Empty seed="lost" title={t('e_not_found')}><Link className="btn main" href="/">Baatpesu</Link></Empty></main>; }
