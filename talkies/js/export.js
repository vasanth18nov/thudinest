import { Muxer, ArrayBufferTarget } from '../vendor/mp4-muxer.mjs';
const tick = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
export async function mixAudio(voice, music, dur, vol = .16) {
  const R = 48000, o = new OfflineAudioContext(2, Math.ceil(dur * R), R), s = o.createBufferSource(), c = o.createDynamicsCompressor(); c.threshold.value = -8; c.ratio.value = 3; c.attack.value = .004; c.connect(o.destination); s.buffer = voice; s.connect(c); s.start();
  if (music) { const m = o.createBufferSource(), g = o.createGain(); m.buffer = music; m.loop = true; m.connect(g); g.connect(c); g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(vol, .8); const e = Math.min(voice.duration, dur - 1); g.gain.setValueAtTime(vol, e); g.gain.linearRampToValueAtTime(vol * 1.7, Math.min(e + .8, dur - .6)); g.gain.linearRampToValueAtTime(0, dur - .05); m.start(); }
  return o.startRendering();
}
async function pickVideo(w, h, fps) {
  if (!('VideoEncoder' in window)) return null; const b = Math.round(w * h * fps * .17);
  for (const [codec, mux] of [['avc1.640033', 'avc'], ['avc1.640028', 'avc'], ['avc1.4d0028', 'avc'], ['avc1.42e028', 'avc'], ['hvc1.1.6.L123.B0', 'hevc'], ['vp09.00.40.08', 'vp9']]) { const c = { codec, width: w, height: h, bitrate: b, framerate: fps, ...(mux === 'avc' ? { avc: { format: 'avc' } } : {}) }; try { if ((await VideoEncoder.isConfigSupported(c)).supported) return [c, mux]; } catch {} } return null;
}
async function pickAudio() { if (!('AudioEncoder' in window)) return null; for (const [codec, mux] of [['mp4a.40.2', 'aac'], ['opus', 'opus']]) { const c = { codec, sampleRate: 48000, numberOfChannels: 2, bitrate: 160000 }; try { if ((await AudioEncoder.isConfigSupported(c)).supported) return [c, mux]; } catch {} } return null; }
// draw(t) must paint `canvas`
export async function exportMp4({ canvas, draw, dur, fps = 30, audio, onProgress, signal }) {
  const W = canvas.width, H = canvas.height, V = await pickVideo(W, H, fps), U = await pickAudio();
  if (!V || !U) throw new Error('This browser cannot write MP4 files. Open this page in Chrome or Edge on your Mac.');
  const target = new ArrayBufferTarget(), mux = new Muxer({ target, video: { codec: V[1], width: W, height: H, frameRate: fps }, audio: { codec: U[1], sampleRate: 48000, numberOfChannels: 2 }, fastStart: 'in-memory', firstTimestampBehavior: 'offset' });
  let bad = null; const ve = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: e => bad = e }), ae = new AudioEncoder({ output: (c, m) => mux.addAudioChunk(c, m), error: e => bad = e }); ve.configure(V[0]); ae.configure(U[0]);
  const N = audio.length, Q = 4800, a = audio.getChannelData(0), b = audio.numberOfChannels > 1 ? audio.getChannelData(1) : a;
  for (let i = 0; i < N; i += Q) { const n = Math.min(Q, N - i), d = new Float32Array(n * 2); d.set(a.subarray(i, i + n)); d.set(b.subarray(i, i + n), n); const x = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i / 48000 * 1e6), data: d }); ae.encode(x); x.close(); while (ae.encodeQueueSize > 20) await tick(); }
  await ae.flush(); const F = Math.round(dur * fps), t0 = performance.now();
  for (let i = 0; i < F; i++) { if (bad) throw bad; if (signal?.aborted) { ve.close(); ae.close(); throw new DOMException('Stopped', 'AbortError'); } draw(i / fps); const f = new VideoFrame(canvas, { timestamp: Math.round(i / fps * 1e6), duration: Math.round(1e6 / fps) }); ve.encode(f, { keyFrame: i % (fps * 2) === 0 }); f.close(); while (ve.encodeQueueSize > 6) await tick(); if (i % 4 === 0) { onProgress?.((i + 1) / F, (performance.now() - t0) / (i + 1) * (F - i - 1) / 1000); await tick(); } }
  await ve.flush(); if (bad) throw bad; mux.finalize(); ve.close(); ae.close(); onProgress?.(1, 0); return new Blob([target.buffer], { type: 'video/mp4' });
}
