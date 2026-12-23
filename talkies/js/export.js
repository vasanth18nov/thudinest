import { Muxer, ArrayBufferTarget } from '../vendor/mp4-muxer.mjs';
const tick = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
export async function mixAudio(voice, music, dur, vol = .16, plain = false) {
  const R = 48000, o = new OfflineAudioContext(2, Math.ceil(dur * R), R), s = o.createBufferSource(), c = o.createDynamicsCompressor(); c.threshold.value = -8; c.ratio.value = 3; c.attack.value = .004; c.connect(o.destination); s.buffer = voice; s.connect(plain ? o.destination : c); s.start();
  if (music) { const m = o.createBufferSource(), g = o.createGain(); m.buffer = music; m.loop = true; m.connect(g); g.connect(plain ? o.destination : c); g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(vol, .8); const e = Math.min(voice.duration, dur - 1); g.gain.setValueAtTime(vol, e); g.gain.linearRampToValueAtTime(vol * 1.7, Math.min(e + .8, dur - .6)); g.gain.linearRampToValueAtTime(0, dur - .05); m.start(); }
  const out = await o.startRendering(); return !plain && peak(out) < .004 ? mixAudio(voice, music, dur, vol, true) : out;
}
async function pickVideo(w, h, fps) {
  if (!('VideoEncoder' in window)) return null; const b = Math.round(w * h * fps * .17);
  for (const [codec, mux] of [['avc1.640033', 'avc'], ['avc1.640028', 'avc'], ['avc1.4d0028', 'avc'], ['avc1.42e028', 'avc'], ['hvc1.1.6.L123.B0', 'hevc'], ['vp09.00.40.08', 'vp9']]) { const c = { codec, width: w, height: h, bitrate: b, framerate: fps, ...(mux === 'avc' ? { avc: { format: 'avc' } } : {}) }; try { if ((await VideoEncoder.isConfigSupported(c)).supported) return [c, mux]; } catch {} } return null;
}
// Sound is always AAC, the one format every phone, player and social app can play.
// It is made by a bundled encoder, because several browsers cannot write AAC themselves.
const RATE = 48000, BITS = 160000;
async function bundledAac(audio) {
  const w = new Worker(new URL('../vendor/aac-encoder.worker.js', import.meta.url)), wait = new Map(); let id = 0, dead = null;
  w.onmessage = ({ data }) => { const q = wait.get(data.id); wait.delete(data.id); data.success ? q?.ok(data.data) : q?.no(new Error('The sound encoder stopped: ' + (data.error?.message || data.error))); };
  w.onerror = e => { dead = new Error(e.message || 'The sound encoder did not load.'); for (const q of wait.values()) q.no(dead); wait.clear(); };
  const send = (type, data, move = []) => new Promise((ok, no) => { if (dead) return no(dead); wait.set(++id, { ok, no }); w.postMessage({ id, command: { type, data } }, move); });
  try {
    const slow = new Promise((_, no) => setTimeout(() => no(new Error('The sound encoder took too long to load.')), 40000)), { ctx, frameSize: Z, extradata } = await Promise.race([send('init', { numberOfChannels: 2, sampleRate: RATE, bitrate: BITS }), slow]);
    const L = audio.getChannelData(0), Rr = audio.numberOfChannels > 1 ? audio.getChannelData(1) : L, out = []; let batch = [];
    for (let i = 0; i < L.length; i += Z) { const d = new Float32Array(Z * 2), n = Math.min(Z, L.length - i); for (let k = 0; k < n; k++) { d[k * 2] = L[i + k]; d[k * 2 + 1] = Rr[i + k]; } batch.push(send('encode', { ctx, audioData: d.buffer, timestamp: i }, [d.buffer])); if (batch.length > 60) { for (const x of await Promise.all(batch)) out.push(...x.packets); batch = []; } }
    for (const x of await Promise.all(batch)) out.push(...x.packets); out.push(...(await send('flush', { ctx })).packets);
    return { config: new Uint8Array(extradata), packets: out.map(p => ({ data: new Uint8Array(p.encodedData), t: p.pts / RATE * 1e6, d: p.duration / RATE * 1e6 })) };
  } finally { w.terminate(); }
}
async function nativeAac(audio) {
  const c = { codec: 'mp4a.40.2', sampleRate: RATE, numberOfChannels: 2, bitrate: BITS }; if (!('AudioEncoder' in window) || !(await AudioEncoder.isConfigSupported(c)).supported) throw new Error('no AAC here');
  const packets = []; let config = null, bad = null; const e = new AudioEncoder({ output: (k, m) => { const d = m?.decoderConfig?.description; if (d) config = new Uint8Array(d.buffer ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d.slice(0)); const data = new Uint8Array(k.byteLength); k.copyTo(data); packets.push({ data, t: k.timestamp, d: k.duration }); }, error: x => bad = x }); e.configure(c);
  const L = audio.getChannelData(0), Rr = audio.numberOfChannels > 1 ? audio.getChannelData(1) : L; for (let i = 0; i < L.length; i += 4800) { const n = Math.min(4800, L.length - i), d = new Float32Array(n * 2); d.set(L.subarray(i, i + n)); d.set(Rr.subarray(i, i + n), n); const x = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i / RATE * 1e6), data: d }); e.encode(x); x.close(); while (e.encodeQueueSize > 20) await tick(); }
  await e.flush(); e.close(); if (bad) throw bad; return { config: config || new Uint8Array([0x11, 0x90]), packets };
}
const peak = b => { let m = 0; for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i += 23) { const v = Math.abs(d[i]); if (v > m) m = v; } } return m; };
const addSound = (mux, S) => S.packets.forEach((p, i) => mux.addAudioChunkRaw(p.data, 'key', Math.max(0, p.t - S.packets[0].t), p.d, i ? undefined : { decoderConfig: { codec: 'mp4a.40.2', sampleRate: RATE, numberOfChannels: 2, description: S.config } }));
async function heard(S) { // play the finished sound back to ourselves before it goes into the video
  const target = new ArrayBufferTarget(), m = new Muxer({ target, audio: { codec: 'aac', sampleRate: RATE, numberOfChannels: 2 }, fastStart: 'in-memory' }); addSound(m, S); m.finalize(); const C = window.OfflineAudioContext, c = new C(2, RATE, RATE); return peak(await c.decodeAudioData(target.buffer)) > .004;
}
async function makeSound(audio) {
  if (peak(audio) < .004) throw new Error('The mixed sound came out silent. Upload the voiceover again and save once more.'); let why;
  for (const f of [bundledAac, nativeAac]) try { const S = await f(audio); if (S.packets.length && await heard(S)) return S; } catch (e) { why = e; console.warn(e); }
  throw new Error('The sound could not be written on this browser, so nothing was saved. ' + (why?.message || '') + ' Try Chrome on your Mac.');
}
// draw(t) must paint `canvas`
export async function exportMp4({ canvas, draw, dur, fps = 30, audio, onProgress, signal }) {
  const W = canvas.width, H = canvas.height, V = await pickVideo(W, H, fps);
  if (!V) throw new Error('This browser cannot write MP4 files. Open this page in Chrome or Edge on your Mac.');
  const sound = await makeSound(audio), target = new ArrayBufferTarget(), mux = new Muxer({ target, video: { codec: V[1], width: W, height: H, frameRate: fps }, audio: { codec: 'aac', sampleRate: 48000, numberOfChannels: 2 }, fastStart: 'in-memory', firstTimestampBehavior: 'offset' });
  let bad = null; const ve = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: e => bad = e }); ve.configure(V[0]); addSound(mux, sound);
  const F = Math.round(dur * fps), t0 = performance.now();
  for (let i = 0; i < F; i++) { if (bad) throw bad; if (signal?.aborted) { ve.close(); throw new DOMException('Stopped', 'AbortError'); } await draw(i / fps); const f = new VideoFrame(canvas, { timestamp: Math.round(i / fps * 1e6), duration: Math.round(1e6 / fps) }); ve.encode(f, { keyFrame: i % (fps * 2) === 0 }); f.close(); while (ve.encodeQueueSize > 6) await tick(); if (i % 4 === 0) { onProgress?.((i + 1) / F, (performance.now() - t0) / (i + 1) * (F - i - 1) / 1000); await tick(); } }
  await ve.flush(); if (bad) throw bad; mux.finalize(); ve.close(); onProgress?.(1, 0); return new Blob([target.buffer], { type: 'video/mp4' });
}
