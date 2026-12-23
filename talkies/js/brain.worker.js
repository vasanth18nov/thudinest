// Runs the free models inside the browser. Nothing leaves the device.
import { pipeline, env, AutoTokenizer, AutoProcessor, CLIPTextModelWithProjection, CLIPVisionModelWithProjection, RawImage } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1';
env.allowLocalModels = false;
let gpu = null; const hasGpu = async () => gpu ??= !!(self.navigator.gpu && await navigator.gpu.requestAdapter().catch(() => null));
const M = {}, once = (k, f) => M[k] ??= f().catch(e => { delete M[k]; throw e; });
const track = (id, label) => { const f = {}; return p => { if (p.status === 'progress' && p.total) { f[p.file] = [p.loaded, p.total]; const v = Object.values(f); const l = v.reduce((s, x) => s + x[0], 0), t = v.reduce((s, x) => s + x[1], 0); postMessage({ id, progress: { label, loaded: l, total: t } }); } }; };
const norm = t => { const [n, d] = t.dims, o = []; for (let i = 0; i < n; i++) { const v = Array.from(t.data.slice(i * d, i * d + d)), m = Math.hypot(...v) || 1; o.push(v.map(x => x / m)); } return o; };
const CLIP = 'Xenova/clip-vit-base-patch32';
const ops = {
  async hear({ pcm, language, small }, id) {
    if (small) env.backends.onnx.wasm.numThreads = 1;
    const load = dev => pipeline('automatic-speech-recognition', small ? 'onnx-community/whisper-tiny_timestamped' : 'onnx-community/whisper-base_timestamped', { device: dev, dtype: dev === 'webgpu' ? { encoder_model: 'fp32', decoder_model_merged: 'q4' } : 'q8', progress_callback: track(id, 'Downloading the listening model, first time only') });
    const run = async p => p(pcm, { return_timestamps: 'word', chunk_length_s: 30, stride_length_s: 5, ...(language ? { language, task: 'transcribe' } : {}) });
    let p, r; const g = !small && await hasGpu();
    try { p = await once('asr', () => load(g ? 'webgpu' : 'wasm')); postMessage({ id, progress: { label: 'Listening to the voiceover' } }); r = await run(p); if (g && !r.text.trim()) throw new Error('empty'); }
    catch (e) { if (!g) throw e; delete M.asr; p = await once('asr', () => load('wasm')); postMessage({ id, progress: { label: 'Listening to the voiceover' } }); r = await run(p); }
    return (r.chunks || []).map(c => ({ text: c.text.trim(), start: c.timestamp[0], end: c.timestamp[1] ?? c.timestamp[0] + .3 })).filter(w => w.text);
  },
  async text({ list }, id) {
    const [t, m] = await once('ct', () => Promise.all([AutoTokenizer.from_pretrained(CLIP), CLIPTextModelWithProjection.from_pretrained(CLIP, { dtype: 'q8', device: 'wasm', progress_callback: track(id, 'Downloading the picture matcher, first time only') })]));
    const o = []; for (let i = 0; i < list.length; i += 16) o.push(...norm((await m(t(list.slice(i, i + 16), { padding: true, truncation: true }))).text_embeds)); return o;
  },
  async image({ data, w, h }, id) {
    const [p, m] = await once('cv', () => Promise.all([AutoProcessor.from_pretrained(CLIP), CLIPVisionModelWithProjection.from_pretrained(CLIP, { dtype: 'q8', device: 'wasm', progress_callback: track(id, 'Downloading the picture matcher, first time only') })]));
    return norm((await m(await p(new RawImage(new Uint8ClampedArray(data), w, h, 4).rgb()))).image_embeds)[0];
  },
};
onmessage = async ({ data: { id, op, args } }) => { try { postMessage({ id, ok: await ops[op](args, id) }); } catch (e) { postMessage({ id, err: String(e && e.message || e) }); } };
