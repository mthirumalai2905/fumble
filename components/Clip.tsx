'use client';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '@/lib/client';

/** Loops of the real app, made by scripts/record-clips.sh: public/clips/<name>-<lang>. Downloads and plays only while on screen. */
export function Clip({ name, on, label }: { name: 'ask' | 'yes' | 'chat' | 'voice' | 'host'; on: boolean; label: string }) {
  const { lang } = useApp(), r = useRef<HTMLVideoElement>(null), [seen, setSeen] = useState(false), src = `/clips/${name}-${lang}`;
  useEffect(() => { const o = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.25 }); o.observe(r.current!); return () => o.disconnect(); }, [src]);
  useEffect(() => { const v = r.current!; if (on && seen) v.play().catch(() => {}); else v.pause(); }, [on, seen, src]);
  return <video key={src} ref={r} className="phone" src={src + '.mp4'} poster={src + '.webp'} width={600} height={1250} muted loop playsInline preload="none" disablePictureInPicture aria-label={label} />;
}
/** Videos start by themselves unless the visitor asked for less motion or less data. */
export function useMotion() {
  const [on, set] = useState(false);
  useEffect(() => { set(!matchMedia('(prefers-reduced-motion: reduce)').matches && !(navigator as any).connection?.saveData); }, []);
  return [on, set] as const;
}
