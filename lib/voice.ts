'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { uid, useApp, useLive } from './client';

/** One-to-one WebRTC audio. The man's side always makes the offer; a new offer replaces the old call. */
export function useVoice(sid: string, isHost: boolean, ice: { servers: any[]; relayOnly: boolean } | null) {
  const { send } = useApp(), [state, setState] = useState<'idle' | 'joined' | 'on'>('idle'), [muted, setMuted] = useState(false), [level, setLevel] = useState(0);
  const mic = useRef<MediaStream | null>(null), pc = useRef<RTCPeerConnection | null>(null), queue = useRef<any[]>([]), audio = useRef<HTMLAudioElement | null>(null), raf = useRef(0), call = useRef(''), ctx = useRef<AudioContext | null>(null);
  const fresh = useCallback((k: string) => {
    call.current = k; pc.current?.close(); queue.current = [];
    const p = pc.current = new RTCPeerConnection({ iceServers: ice?.servers ?? [], iceTransportPolicy: ice?.relayOnly ? 'relay' : 'all' });
    mic.current!.getTracks().forEach(t => p.addTrack(t, mic.current!));
    p.onicecandidate = e => { if (e.candidate) send({ t: 'signal', sid, d: { k, c: e.candidate.toJSON() } }); };
    p.onconnectionstatechange = () => { if (p === pc.current) setState(p.connectionState === 'connected' ? 'on' : 'joined'); };
    p.ontrack = e => {
      const a = audio.current ??= new Audio(); a.srcObject = e.streams[0]; a.play().catch(() => {});
      ctx.current?.close(); const c = ctx.current = new AudioContext(), an = c.createAnalyser(); an.fftSize = 256; c.createMediaStreamSource(e.streams[0]).connect(an);
      const buf = new Uint8Array(an.frequencyBinCount); cancelAnimationFrame(raf.current);
      const loop = () => { an.getByteFrequencyData(buf); setLevel(Math.round(buf.reduce((x, y) => x + y, 0) / buf.length / 8) / 10); raf.current = requestAnimationFrame(loop); }; loop();
    };
    return p;
  }, [ice, send, sid]);
  const offer = useCallback(async () => { const k = uid(), p = fresh(k); await p.setLocalDescription(await p.createOffer()); if (call.current === k) send({ t: 'signal', sid, d: { k, sdp: p.localDescription } }); }, [fresh, send, sid]);
  useLive(async e => {
    if (!mic.current) return;
    if (e.t === 'up') send({ t: 'join', sid });
    if (e.t === 'peer_joined' && e.id === sid && !isHost) offer();
    if (e.t !== 'signal' || e.sid !== sid) return;
    const flush = async (p: RTCPeerConnection) => { for (const c of queue.current.splice(0)) await p.addIceCandidate(c).catch(() => {}); };
    if (e.d.sdp?.type === 'offer' && isHost) { const p = fresh(e.d.k); await p.setRemoteDescription(e.d.sdp); await flush(p); await p.setLocalDescription(await p.createAnswer()); send({ t: 'signal', sid, d: { k: e.d.k, sdp: p.localDescription } }); }
    else if (e.d.k !== call.current) return; // left over from an earlier attempt
    else if (e.d.sdp?.type === 'answer' && !isHost && pc.current?.signalingState === 'have-local-offer') { await pc.current.setRemoteDescription(e.d.sdp); await flush(pc.current); }
    else if (e.d.c) { if (pc.current?.remoteDescription) await pc.current.addIceCandidate(e.d.c).catch(() => {}); else queue.current.push(e.d.c); }
  });
  const join = useCallback(async () => { mic.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); setState('joined'); send({ t: 'join', sid }); }, [send, sid]);
  const stop = useCallback(() => { cancelAnimationFrame(raf.current); pc.current?.close(); pc.current = null; mic.current?.getTracks().forEach(t => t.stop()); mic.current = null; ctx.current?.close().catch(() => {}); ctx.current = null; if (audio.current) audio.current.srcObject = null; setLevel(0); setState('idle'); }, []);
  useEffect(() => stop, [stop]);
  return { state, join, stop, level, muted, toggle: () => setMuted(m => { mic.current?.getAudioTracks().forEach(t => { t.enabled = m; }); return !m; }) };
}
