// Speaks a line with the free Kokoro voices, inside the browser. The model is downloaded once and kept by the browser.
import { KokoroTTS } from 'https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js';
let tts = null; const files = {};
const load = () => tts ??= KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'wasm', progress_callback: p => { if (p.status === 'progress' && p.total) { files[p.file] = [p.loaded, p.total]; const v = Object.values(files); postMessage({ progress: [v.reduce((s, x) => s + x[0], 0), v.reduce((s, x) => s + x[1], 0)] }); } } }).catch(e => { tts = null; throw e; });
let queue = Promise.resolve();
onmessage = ({ data: { id, text, voice, speed } }) => { queue = queue.then(async () => { try { const t = await load(); if (!text) return postMessage({ id, ok: 1 }); const a = await t.generate(text, { voice, speed }), x = a.audio instanceof Float32Array ? a.audio : Float32Array.from(a.audio); postMessage({ id, ok: x, sr: a.sampling_rate }, [x.buffer]); } catch (e) { postMessage({ id, err: String(e?.message || e) }); } }); };
