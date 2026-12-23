import { Engine } from './engine.js?v=4';
import { TIGER } from './tiger.js?v=4';
import { BUILTIN, paint } from './backdrops.js?v=1';
import { decode, mono16k, analyse, applyWords, alignScript, toSentences } from './voice.js?v=4';
import { plan, POSES, SHOTS, REACTS, LABELS } from './director.js?v=4';
import { frame, overlay, captionGroups, colourOf, signTexture, buildReacts, SIZES, TAIL } from './timeline.js?v=4';
import { ask } from './brain.js?v=1';
import { exportMp4, mixAudio } from './export.js?v=1';

const $ = id => document.getElementById(id), view = $('view'), vg = view.getContext('2d');
const S = { file: false, voice: null, A: null, words: null, heard: null, music: null, plan: null, bds: new Map(), playing: false, t: 0, busy: false, take: 0 };
let E, D = null;
// Pictures stay compressed in memory. Only the poses in use sit on the graphics chip, newest last.
const char = { name: 'Tiger', asp: TIGER.aspect, poses: TIGER.poses, hot: new Map(),
  get(i) { let k = char.poses[i]?.img ? i : 0; const p = char.poses[k]; if (!p?.img) return null; let L = char.hot.get(k); if (L) char.hot.delete(k); else { L = {}; for (const n in p.img) L[n] = { ...E.texture(p.img[n], p.img[n].naturalWidth, p.img[n].naturalHeight), crop: p.files[n].crop }; while (char.hot.size >= 7) { const [o, x] = char.hot.entries().next().value; for (const n in x) E.free(x[n]); char.hot.delete(o); } } char.hot.set(k, L); return { rig: p.rig, layers: L }; },
  load(i) { const p = char.poses[i]; return p.wait ??= Promise.all(Object.entries(p.files).map(async ([n, f]) => [n, await image(f.src)])).then(a => { p.img = Object.fromEntries(a); }).catch(e => { p.wait = null; throw e; }); } };
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const say = (el, t, bad) => { el.textContent = t; el.classList.toggle('bad', !!bad); };
const bar = (el, v) => { el.hidden = v == null; if (v != null) el.firstElementChild.style.width = Math.round(v * 100) + '%'; };
const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('A picture did not load. Refresh the page to try again.')); i.src = src; });

// ---------- small store for your own pictures
const db = new Promise(ok => { try { const r = indexedDB.open('talkies', 1); r.onupgradeneeded = () => r.result.createObjectStore('bd', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } });
const store = async (mode, f) => { const d = await db; if (!d) return []; return new Promise(ok => { const x = d.transaction('bd', mode), r = f(x.objectStore('bd')); x.oncomplete = () => ok(r?.result ?? []); x.onerror = x.onabort = () => ok([]); }); };

// ---------- backdrops
function addBd(b, canvas) { const c = colourOf(canvas); b.tex = E.texture(canvas); Object.assign(b, c); const th = document.createElement('canvas'); th.width = th.height = 220; const k = Math.max(220 / canvas.width, 220 / canvas.height); th.getContext('2d').drawImage(canvas, (220 - canvas.width * k) / 2, (220 - canvas.height * k) / 2, canvas.width * k, canvas.height * k); b.thumb = th; S.bds.set(b.id, b); }
async function fileCanvas(blob) { const i = await image(URL.createObjectURL(blob)), k = Math.min(1, 1920 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(i.src); return c; }
function drawBds() {
  $('bds').replaceChildren(...[...S.bds.values()].sort((a, b) => (b.mine ? 1 : 0) - (a.mine ? 1 : 0)).map(b => { const d = document.createElement('div'); d.className = 'bd'; d.append(b.thumb);
    if (b.mine) { const n = document.createElement('input'); n.type = 'text'; n.value = b.name; n.setAttribute('aria-label', 'Name of this background'); n.onchange = () => { b.name = n.value.trim() || 'My picture'; save(b); if (S.A) direct(); }; const x = document.createElement('button'); x.textContent = '×'; x.setAttribute('aria-label', 'Remove ' + b.name); x.onclick = () => { E.free(b.tex); S.bds.delete(b.id); store('readwrite', s => s.delete(b.id)); drawBds(); if (S.A) direct(); }; d.append(n, x); }
    else { const n = document.createElement('span'); n.textContent = b.name; d.append(n); } return d; }));
}
const save = b => store('readwrite', s => s.put({ id: b.id, name: b.name, tags: b.tags, emb: b.emb, blob: b.blob }));
const tidy = n => { const w = n.replace(/\.[a-z0-9]+$/i, '').replace(/[_\-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim(); return !w || /^(img|dsc|image|photo|screenshot|whatsapp|pexels|unsplash|gemini|chatgpt|download|[\d\s()]+$)/i.test(w) ? '' : w.replace(/\b\d{3,}\b/g, '').trim().slice(0, 32); };
$('bgs').onchange = async e => {
  const files = [...e.target.files]; e.target.value = ''; let ok = 0; const fresh = [];
  for (const f of files) try { const c = await fileCanvas(f), b = { id: 'my' + Date.now().toString(36) + ok, name: tidy(f.name) || 'My picture', auto: !tidy(f.name), tags: [], mine: true }; b.blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); addBd(b, c); save(b); fresh.push(b); ok++; } catch { say($('bsay'), `${f.name} could not be opened. Use JPG, PNG or WebP.`, true); }
  drawBds(); if (ok) { say($('bsay'), `${ok} added. Looking at ${ok > 1 ? 'them' : 'it'} to work out what ${ok > 1 ? 'they show' : 'it shows'}.`); if (S.A) direct(); look(fresh); }
};
let labelVec = null;
async function look(list) { // recognise pictures so the prompt can find them even without a name
  try { const pr = p => p.total && say($('bsay'), `${p.label}: ${Math.round(p.loaded / 1e6)} of ${Math.round(p.total / 1e6)} MB`);
    for (const b of list) { const c = document.createElement('canvas'); c.width = c.height = 224; const k = Math.max(224 / b.tex.w, 224 / b.tex.h), i = await image(URL.createObjectURL(b.blob)); c.getContext('2d').drawImage(i, (224 - b.tex.w * k) / 2, (224 - b.tex.h * k) / 2, b.tex.w * k, b.tex.h * k); URL.revokeObjectURL(i.src); const d = c.getContext('2d').getImageData(0, 0, 224, 224).data; b.emb = await ask('image', { data: d.buffer, w: 224, h: 224 }, pr);
      labelVec ??= await ask('text', { list: LABELS.map(l => `a photo of ${l}`) }, pr); const r = labelVec.map((v, i) => [v.reduce((s, x, k) => s + x * b.emb[k], 0), LABELS[i]]).sort((a, z) => z[0] - a[0]); b.tags = r.slice(0, 3).filter(x => x[0] > r[0][0] - .02).map(x => x[1]); if (b.auto) { b.name = r[0][1][0].toUpperCase() + r[0][1].slice(1); b.auto = false; } save(b); }
    drawBds(); say($('bsay'), 'Pictures recognised. Rename any that are wrong.'); if (S.A) direct();
  } catch { say($('bsay'), 'The picture reader could not load, so name each picture by what it shows. The prompt finds them by name.'); }
}

// ---------- voice
async function takeVoice(buf, words, trim) {
  if (trim) { const q = await analyse(await mono16k(buf)); if (q.speech.length) { const a = Math.max(0, q.speech[0][0] - .2), b = Math.min(buf.duration, q.speech[q.speech.length - 1][1] + .35), R = buf.sampleRate, n = Math.max(1, Math.floor((b - a) * R)), o = new AudioBuffer({ length: n, numberOfChannels: buf.numberOfChannels, sampleRate: R }); for (let c = 0; c < o.numberOfChannels; c++) o.copyToChannel(buf.getChannelData(c).subarray(Math.floor(a * R), Math.floor(a * R) + n), c); buf = o; } }
  const me = ++S.take; stop(); S.t = 0; S.voice = buf; S.heard = S.words = null; say($('vsay'), 'Reading the sound'); $('save').disabled = true; $('done').hidden = true;
  const pcm = await mono16k(buf), A = await analyse(pcm); if (me !== S.take) return; if (!A.speech.length) { say($('vsay'), 'No speech was found in this file. Try another recording.', true); return; } S.A = A;
  if (words) { S.words = words; applyWords(A, words); await direct(); say($('vsay'), 'Sample voice ready. Press play.'); return; }
  const typed = $('script').value.trim(); if (typed) { S.words = alignScript(typed, A, null); applyWords(A, S.words); }
  await direct(); say($('vsay'), 'He can speak it now. Listening for the words, so the scenes and captions can follow.');
  try {
    const w = await ask('hear', { pcm, language: $('lang').value || null }, p => { if (me !== S.take) return; if (p.total) { say($('vsay'), `${p.label}: ${Math.round(p.loaded / 1e6)} of ${Math.round(p.total / 1e6)} MB. You can already press play.`); bar($('vbar'), p.loaded / p.total); } else { say($('vsay'), p.label); bar($('vbar'), 1); } });
    if (me !== S.take) return; bar($('vbar'), null); S.heard = w.filter(x => x.end > x.start - .01 && x.start < buf.duration); S.heard.forEach(x => { if (x.end - x.start < .06) x.end = x.start + .06; });
    const t2 = $('script').value.trim(); S.words = t2 ? alignScript(t2, A, S.heard) : S.heard; if (!t2) { S.typed = false; $('script').value = S.heard.map(x => x.text).join(' '); } applyWords(A, S.words); await direct(); say($('vsay'), `Heard ${S.words.length} words. If any are wrong, correct them in the script and match again.`);
  } catch (err) { if (me !== S.take) return; bar($('vbar'), null); console.warn(err); say($('vsay'), S.words ? 'The listening model could not load, so the pasted script is used.' : 'The listening model could not load. He still speaks. Paste the script below for captions and scene matching.', !S.words); if (!S.words) document.querySelector('.pink details').open = true; }
}
const tooLong = b => { if (b.duration > 305) throw new Error('This recording is longer than 5 minutes. Trim it and upload again.'); if (b.duration < .5) throw new Error('This recording is too short.'); return b; };
$('voice').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; say($('vsay'), 'Opening ' + f.name); if (!S.typed) $('script').value = ''; try { let b; try { b = await decode(await f.arrayBuffer()); } catch { throw new Error('This file could not be read. Save it as MP3, WAV or M4A and try again.'); } S.file = true; await takeVoice(tooLong(b)); } catch (x) { say($('vsay'), x.message, true); } };
$('script').oninput = () => { S.typed = !!$('script').value.trim(); };
$('lang').onchange = () => { if (S.file && S.voice) { if (!S.typed) $('script').value = ''; takeVoice(S.voice); } };
$('sample').onclick = async () => { $('sample').disabled = true; try { const [a, w] = await Promise.all([fetch('tiger/sample.mp3').then(r => r.arrayBuffer()), fetch('tiger/sample.json').then(r => r.json())]); S.typed = false; $('script').value = w.map(x => x.text).join(' '); if (!$('prompt').value.trim()) $('prompt').value = 'Start in his library, show the jungle when he talks about the hunt, the office when he talks about work, and end in the library. Cinematic, yellow captions.'; S.file = false; await takeVoice(await decode(a), w); play(); } catch { say($('vsay'), 'The sample did not load. Check your connection and try again.', true); } $('sample').disabled = false; };
$('usescript').onclick = async () => { if (!S.A) return say($('vsay'), 'Upload the voiceover first, then match the script.', true); const t = $('script').value.trim(); if (!t) return; S.words = alignScript(t, S.A, S.heard); applyWords(S.A, S.words); await direct(); say($('vsay'), `Script matched, ${S.words.length} words.`); };

// ---------- record on this device
const R = { rec: null, stream: null, blob: null, url: null };
const booth = on => { $('booth').hidden = !on; $('rec').disabled = on; };
function hush() { cancelAnimationFrame(R.raf); R.stream?.getTracks().forEach(t => t.stop()); R.ac?.close().catch(() => { }); R.stream = R.ac = null; }
async function record() {
  if (S.busy) return; stop(); if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return say($('vsay'), 'This browser cannot record. Use Chrome, Edge or Safari, or upload a file.', true);
  try { R.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); }
  catch (e) { return say($('vsay'), e.name === 'NotFoundError' ? 'No microphone was found. Connect one, or upload a file.' : 'The microphone is blocked. Allow it for thudinest.com in your browser settings, then press Record again.', true); }
  const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported(t)), parts = []; R.rec = new MediaRecorder(R.stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 160000 }); R.drop = false;
  R.rec.ondataavailable = e => e.data.size && parts.push(e.data);
  R.rec.onstop = () => { hush(); if (R.drop || !parts.length) { booth(false); return; } R.blob = new Blob(parts, { type: R.rec.mimeType || type || 'audio/webm' }); if (R.url) URL.revokeObjectURL(R.url); R.url = URL.createObjectURL(R.blob); $('rplay').src = R.url; $('rsave').href = R.url; $('rsave').download = 'my voice.' + (/mp4/.test(R.blob.type) ? 'm4a' : /ogg/.test(R.blob.type) ? 'ogg' : 'webm'); $('ron').hidden = true; $('rdone').hidden = false; say($('vsay'), 'Listen to your take, then use it or record again.'); };
  const sc = S.typed ? $('script').value.trim() : ''; $('prompter').hidden = !sc; $('prompter').textContent = sc; $('ron').hidden = false; $('rdone').hidden = true; booth(true); say($('vsay'), 'Recording. Speak close to the microphone in a quiet room.');
  R.ac = new (window.AudioContext || window.webkitAudioContext)(); const an = R.ac.createAnalyser(); an.fftSize = 1024; R.ac.createMediaStreamSource(R.stream).connect(an); const buf = new Uint8Array(1024), lv = [], c = $('meter'), g = c.getContext('2d'); const t0 = performance.now(); let was = 0; R.rec.start(1000);
  const tick = n => { R.raf = requestAnimationFrame(tick); const t = (n - t0) / 1000; $('rtime').textContent = mmss(Math.max(0, t)); if (t >= 300) return R.rec.state === 'recording' && R.rec.stop(); if (n - was < 50) return; was = n; an.getByteTimeDomainData(buf); let m = 0; for (const x of buf) m = Math.max(m, Math.abs(x - 128) / 128); lv.push(m); if (lv.length > 100) lv.shift(); g.clearRect(0, 0, 600, 88); lv.forEach((v, i) => { const h = Math.max(4, Math.min(1, v * 1.5) * 84); g.fillStyle = v > .97 ? '#ff5147' : '#f6d766'; g.fillRect(i * 6, (88 - h) / 2, 4, h); }); }; R.raf = requestAnimationFrame(tick);
}
$('rec').onclick = record; $('ragain').onclick = () => { $('rplay').pause(); record(); };
$('rstop').onclick = () => R.rec?.state === 'recording' && R.rec.stop();
$('rcancel').onclick = () => { R.drop = true; if (R.rec?.state === 'recording') R.rec.stop(); else { hush(); booth(false); } say($('vsay'), 'Recording cancelled.'); };
$('ruse').onclick = async () => { $('rplay').pause(); booth(false); say($('vsay'), 'Opening your recording'); try { const b = tooLong(await decode(await R.blob.arrayBuffer())); S.file = true; if (!S.typed) $('script').value = ''; await takeVoice(b, null, true); } catch (x) { booth(true); say($('vsay'), x.message || 'This take could not be read. Record it again.', true); } };

// ---------- the director
const vec = new Map();
async function direct() {
  if (!S.A) return say($('vsay'), 'Upload a voiceover first. The scenes follow what he says.', true);
  const bds = [...S.bds.values()], sentences = toSentences(S.words, S.A), dur = S.voice.duration + TAIL, prompt = $('prompt').value; const ctx = { prompt, sentences, duration: dur, bds, chars: [char], seed: 11 };
  let P = plan(ctx); const seen = bds.filter(b => b.emb);
  if (seen.length > 1 && S.words) try { const need = [...new Set(P.scenes.map(s => s.text))].filter(t => t && !vec.has(t)); if (need.length) (await ask('text', { list: need })).forEach((v, i) => vec.set(need[i], v)); const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0); P = plan({ ...ctx, sim: (t, b) => { const v = vec.get(t); if (!v || !b.emb) return 0; const all = seen.map(q => dot(v, q.emb)), m = all.reduce((a, x) => a + x, 0) / all.length; return Math.min(.6, Math.max(0, (dot(v, b.emb) - m) * 12)); } }); } catch { /* names are enough */ }
  S.plan = P; if (P.format) $('format').value = P.format; if (P.captions != null) $('caps').value = P.captions ? '1' : ''; if (P.capColor) $('capcol').value = P.capColor; if (prompt.trim()) $('grade').value = P.grade;
  $('notes').replaceChildren(...P.notes.map(n => li(n)), ...P.missing.map(m => li(`No “${m}” picture yet. Add one in Backgrounds.`, 1)));
  await Promise.all([...new Set(P.scenes.map(s => s.pose))].map(i => char.load(i)));
  rebuild(); $('save').disabled = false; say($('xsay'), 'Saves as MP4, ready for Shorts and Reels.');
}
const li = (t, w) => { const l = document.createElement('li'); l.textContent = t; if (w) l.className = 'warn'; return l; };
$('direct').onclick = () => direct().then(() => { if (S.A && !S.playing) seek(0); });
let signTex = null, signText = null;
function rebuild() {
  const f = $('format').value; $('screen').dataset.f = f; const [w, h] = SIZES[f], k = matchMedia('(max-width:860px)').matches ? .5 : .6; view.width = Math.round(w * k / 2) * 2; view.height = Math.round(h * k / 2) * 2;
  const st = $('sign').value.trim(); if (st !== signText) { E.free(signTex); signTex = st ? E.texture(signTexture(st)) : null; signText = st; }
  if (!S.plan) { D = idle(); return; }
  const dur = S.voice.duration + TAIL; D = { A: S.A, dur, voiceEnd: Math.min(S.voice.duration, S.A.speech[S.A.speech.length - 1][1]), scenes: S.plan.scenes, sentences: toSentences(S.words, S.A), char, bds: S.bds, grade: $('grade').value, captions: !!$('caps').value && !!S.words, capColor: $('capcol').value, groups: captionGroups(S.words, w, h), endText: $('endtext').value.trim(), sign: signTex, mouth: +$('mouth').value };
  D.reacts = buildReacts(D); $('track').setAttribute('aria-valuemax', dur.toFixed(1)); listScenes(); wave(); paintAt(S.t);
}
function idle() { const n = 100, z = new Float32Array(n); return { A: { jaw: z, wide: z, emph: z, loud: z }, dur: 1e9, voiceEnd: 1e8, idle: true, scenes: [{ start: 0, end: 1e9, bd: 'library', pose: 0, shot: 'medium', seed: 5, push: 1, react: 'auto' }], sentences: [], reacts: [[3, 5.4, 'curious'], [8, 11, 'smile'], [14, 16.4, 'surprise'], [20, 23, 'doubt']].map(([a, b, k]) => ({ a, b, k, v: .8 })), char, bds: S.bds, grade: 'natural', sign: signTex }; }

const opt = (o, v) => o.map(([k, n]) => { const e = document.createElement('option'); e.value = k; e.textContent = n; e.selected = String(k) === String(v); return e; });
function listScenes() {
  const P = S.plan.scenes; say($('ssay'), `${P.length} scene${P.length > 1 ? 's' : ''}. Tap a picture to jump to it.`);
  $('scenes').replaceChildren(...P.map((s, i) => { const l = document.createElement('li'); l.className = 'sc'; const b = document.createElement('button'), c = document.createElement('canvas'); b.setAttribute('aria-label', `Go to scene ${i + 1}`); b.append(c); s.cv = c; b.onclick = () => seek(s.start + .05); const p = document.createElement('p'), t = document.createElement('b'); t.textContent = mmss(s.start); p.append(t, s.text || 'Speaking'); const q = document.createElement('div'); q.className = 'pick';
    const mk = (lab, o, key, num) => { const x = document.createElement('select'); x.setAttribute('aria-label', `${lab} for scene ${i + 1}`); x.append(...opt(o, s[key])); x.onchange = async () => { s[key] = num ? +x.value : x.value; if (key === 'pose') await char.load(s.pose); D.reacts = buildReacts(D); thumb(s); seek(Math.min(s.end - .1, s.start + .6)); }; return x; };
    q.append(mk('Background', [...S.bds.values()].map(b => [b.id, b.name]), 'bd'), mk('Pose', POSES.map((x, k) => [k, x.name]), 'pose', 1), mk('Face', [['auto', 'Face: auto'], ...Object.entries(REACTS).map(([k, r]) => [k, r.name])], 'react'), mk('Camera', ['wide', 'medium', 'close'].map(k => [k, SHOTS[k]]), 'shot')); l.append(b, p, q); s.li = l; return l; }));
  P.forEach((s, i) => setTimeout(() => S.plan && S.plan.scenes === P && thumb(s), 30 + i * 25));
}
function thumb(s) { const [w, h] = SIZES[$('format').value], k = 164 / w, W = 164, H = Math.round(h * k); s.cv.width = W; s.cv.height = H; const t = Math.min(s.end - .05, s.start + Math.min(1.1, (s.end - s.start) / 2)); s.cv.getContext('2d').drawImage(E.render(frame(D, t, W, H)), 0, 0); if (!S.playing) paintAt(S.t); }
const HUE = ['#f4b7c3', '#f6d766', '#a8d2e8', '#f7ba8c', '#cfe4d6'];
function wave() { const c = $('wave'), r = c.getBoundingClientRect(), W = c.width = Math.max(200, Math.round(r.width * 2)), H = c.height = 108, g = c.getContext('2d'); g.clearRect(0, 0, W, H); if (!D || D.idle) return; const pk = D.A.peaks, m = Math.max(...pk) || 1; for (let x = 0; x < W; x += 4) { const t = x / W * D.dur, v = t < D.A.duration ? pk[Math.floor(t / D.A.duration * pk.length)] / m : 0, i = D.scenes.findIndex(s => t < s.end); g.fillStyle = HUE[(i < 0 ? D.scenes.length - 1 : i) % 5]; const h = Math.max(3, v * H * .84); g.fillRect(x, (H - h) / 2, 2.6, h); } g.fillStyle = '#fff'; D.scenes.slice(1).forEach(s => g.fillRect(s.start / D.dur * W - 1, 0, 2, 9)); }

// ---------- playback
let ac, src, mus, t0 = 0;
function paintAt(t) { if (!D || S.busy) return; if (!S.playing && !D.idle) t = Math.max(.6, Math.min(t, D.dur - .9)); const W = view.width, H = view.height; vg.drawImage(E.render(frame(D, t, W, H)), 0, 0); if (!D.idle) overlay(vg, D, t, W, H); }
function ui() { if (!D || D.idle) return; $('head').style.left = Math.min(100, S.t / D.dur * 100) + '%'; $('clock').textContent = `${mmss(S.t)} / ${mmss(D.dur)}`; $('track').setAttribute('aria-valuenow', S.t.toFixed(1)); const i = D.scenes.findIndex(s => S.t < s.end); if (i !== S.cur) { S.cur = i; D.scenes.forEach((s, k) => s.li?.classList.toggle('on', k === i)); } }
function play() { if (!D || D.idle) return say($('vsay'), 'Upload a voiceover or try the sample voice.', true); if (S.busy) return; ac ??= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); if (S.t > D.dur - .1) S.t = 0; src = ac.createBufferSource(); src.buffer = S.voice; src.connect(ac.destination); t0 = ac.currentTime + .05 - S.t; if (S.t < S.voice.duration) src.start(ac.currentTime + .05, S.t); if (S.music) { mus = ac.createBufferSource(); const g = ac.createGain(); g.gain.value = .16; mus.buffer = S.music; mus.loop = true; mus.connect(g).connect(ac.destination); mus.start(ac.currentTime + .05, S.t % S.music.duration); g.gain.setValueAtTime(.16, Math.max(ac.currentTime, t0 + D.dur - 1.4)); g.gain.linearRampToValueAtTime(0, Math.max(ac.currentTime + .05, t0 + D.dur - .1)); } S.playing = true; $('playicon').setAttribute('d', 'M6 4h4v16H6zM14 4h4v16h-4z'); $('play').setAttribute('aria-label', 'Pause'); }
function stop() { for (const s of [src, mus]) try { s?.stop(); } catch { } src = mus = null; S.playing = false; $('playicon').setAttribute('d', 'M7 4v16l13-8z'); $('play').setAttribute('aria-label', 'Play'); }
function seek(t) { const p = S.playing; if (p) stop(); S.t = Math.max(0, Math.min(t, (D?.dur || 0) - .02)); ui(); if (p) play(); else paintAt(S.t); }
$('play').onclick = () => S.playing ? stop() : play();
const tr = $('track'); tr.onpointerdown = e => { if (!D || D.idle) return; tr.setPointerCapture(e.pointerId); const was = S.playing; if (was) stop(); const mv = e => { const r = tr.getBoundingClientRect(); seek((e.clientX - r.left) / r.width * D.dur); }; mv(e); tr.onpointermove = mv; tr.onpointerup = tr.onpointercancel = () => { tr.onpointermove = tr.onpointerup = tr.onpointercancel = null; if (was) play(); }; };
tr.onkeydown = e => { if (e.key === 'ArrowRight') seek(S.t + 1); else if (e.key === 'ArrowLeft') seek(S.t - 1); else if (e.key === ' ') { e.preventDefault(); $('play').click(); } };
let last = 0; function loop(n) { requestAnimationFrame(loop); if (S.busy || !D || document.hidden) return; if (S.playing) { S.t = Math.max(0, ac.currentTime - t0); if (S.t >= D.dur) { stop(); S.t = 0; paintAt(.6); ui(); return; } if (n - last < 30) return; last = n; paintAt(S.t); ui(); } else if (D.idle && n - last > 38) { last = n; paintAt(1 + (n / 1000) % 26); } }

for (const id of ['format', 'grade', 'caps', 'capcol', 'endtext', 'sign', 'mouth']) $(id).onchange = () => { rebuild(); remember(); };
const remember = () => { try { localStorage.setItem('talkies', JSON.stringify({ e: $('endtext').value, s: $('sign').value })); } catch { } };
$('music').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { S.music = await decode(await f.arrayBuffer()); say($('msay'), f.name + ' added.'); } catch { say($('msay'), 'This music file could not be read. Try an MP3.', true); } };

// ---------- save
let stopper = null, url = null;
$('save').onclick = async () => {
  if (stopper) { stopper.abort(); return; } stop(); S.busy = true; stopper = new AbortController(); const b = $('save'); b.textContent = 'Stop saving'; $('done').hidden = true; say($('xsay'), 'Mixing the sound'); bar($('xbar'), 0);
  try { const [W, H] = SIZES[$('format').value], c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { alpha: false }); await document.fonts.load('800 40px "Anek"'); await document.fonts.load('800 40px "Anek Tamil"', 'அ');
    const audio = await mixAudio(S.voice, S.music, D.dur), blob = await exportMp4({ canvas: c, dur: D.dur, fps: 30, audio, signal: stopper.signal, draw: t => { g.drawImage(E.render(frame(D, t, W, H)), 0, 0); overlay(g, D, t, W, H); }, onProgress: (v, s) => { bar($('xbar'), v); say($('xsay'), `Filming ${Math.round(v * 100)}%${s > 2 ? `, about ${s > 90 ? Math.round(s / 60) + ' minutes' : Math.round(s) + ' seconds'} left` : ''}. Keep this tab open.`); } });
    if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(blob); $('dl').href = url; $('done').hidden = false; const f = new File([blob], 'tiger talkies.mp4', { type: 'video/mp4' }); $('share').hidden = !navigator.canShare?.({ files: [f] }); $('share').onclick = () => navigator.share({ files: [f] }).catch(() => { }); say($('xsay'), `Your video is ready: ${W} by ${H}, ${mmss(D.dur)}, ${(blob.size / 1e6).toFixed(1)} MB.`); window.__last = blob;
  } catch (e) { say($('xsay'), e.name === 'AbortError' ? 'Stopped. Nothing was saved.' : e.message, e.name !== 'AbortError'); }
  bar($('xbar'), null); S.busy = false; stopper = null; b.textContent = 'Save the video'; paintAt(S.t);
};

(async () => {
  try { const m = JSON.parse(localStorage.getItem('talkies') || 'null'); if (m) { $('endtext').value = m.e ?? ''; $('sign').value = m.s ?? ''; } } catch { }
  try {
    E = new Engine(); const lib = await image('tiger/library.jpg'), lc = document.createElement('canvas'); lc.width = lib.naturalWidth; lc.height = lib.naturalHeight; lc.getContext('2d').drawImage(lib, 0, 0);
    addBd({ id: 'library', name: 'His library', soft: true, tags: 'library study books bookshelf home wood lamp'.split(' ') }, lc); await char.load(0); const ch = await image(TIGER.chair); char.chair = { ...E.texture(ch, ch.naturalWidth, ch.naturalHeight), crop: [0, 0, TIGER.aspect, 1] }; rebuild(); paintAt(1); $('load').hidden = true; requestAnimationFrame(loop);
    for (const b of BUILTIN) { await new Promise(r => setTimeout(r)); addBd({ ...b }, paint(b.id)); }
    for (const r of await store('readonly', s => s.getAll())) try { addBd({ ...r, mine: true }, await fileCanvas(r.blob)); } catch { } drawBds(); if (S.A) direct(); window.__ready = 1; for (let i = 1; i < char.poses.length; i++) await char.load(i).catch(() => { });
  } catch (e) { $('load').hidden = false; $('load').textContent = e.message; }
})();
window.__t = { S, E: () => E, D: () => D, frame, overlay, takeVoice, decode, direct };
