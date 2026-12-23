// Works out every frame: who is on screen, how they sit, where the head and eyes go.
import { at } from './voice.js';
import { POSES, GRADES, REACTS, feel } from './director.js';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
const drift = (t, s) => (Math.sin(t * .83 + s) + .6 * Math.sin(t * 1.37 + s * 2.1) + .35 * Math.sin(t * 2.51 + s * 3.7)) / 1.95;
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const SIZES = { '9:16': [1080, 1920], '1:1': [1080, 1080], '16:9': [1920, 1080] };
export const TAIL = 2.8;

function blinkAt(t, seed, extra) {
  let v = 0; const one = b => { const d = t - b; if (d > 0 && d < .3) v = Math.max(v, d < .08 ? d / .08 : d < .12 ? 1 : 1 - (d - .12) / .18); };
  const k = Math.floor(t / 3.1); for (let i = k - 1; i <= k; i++) { const b = i * 3.1 + .4 + hash(i + seed) * 2.3; one(b); if (hash(i * 7 + seed) > .84) one(b + .34); } (extra || []).forEach(one); return sm(0, 1, v);
}

// Framing keeps the arms of his chair outside the picture on tall and square videos.
function placeFor(im, shot, W, H) {
  const r = im.rig, asp = im.tex.w / im.tex.h, fx = (r.nose[0] + (r.eyeL[0] + r.eyeR[0]) / 2) / 2, fy = r.nose[1], port = H > W * 1.2, land = W > H * 1.2;
  const s = land ? H * { wide: 1.02, medium: 1.22, close: 1.72 }[shot] : W / asp * (port ? { wide: 1.04, medium: 1.24, close: 1.62 } : { wide: 1.0, medium: 1.16, close: 1.5 })[shot], w = s * asp;
  let cx = W * .5 - s * fx, ty = H * (port ? { wide: .5, medium: .455, close: .435 } : { wide: .4, medium: .43, close: .46 })[shot] - s * fy; if (w >= W) cx = clamp(cx, W - w, 0); if (ty + s < H) ty = H - s; return [s, cx, ty];
}
export function buildReacts(D) { // a reaction for every sentence, eased in and out
  const o = []; D.sentences.forEach((q, i) => {
    const mid = (q.start + q.end) / 2, sc = D.scenes.find(s => mid < s.end) || D.scenes[D.scenes.length - 1]; let k = sc.react && sc.react !== 'auto' ? sc.react : q.text ? feel(q.text, i, D.sentences.length) : i === D.sentences.length - 1 ? 'smile' : ['calm', 'curious', 'calm', 'smile', 'serious', 'surprise', 'doubt'][Math.floor(hash(i * 3.7 + 2) * 7)];
    if (k === 'calm' && (!sc.react || sc.react === 'auto') && hash(i * 5.1) > .62) { o.push({ a: q.start, b: Math.min(q.end, q.start + 1.6), k: ['curious', 'smile', 'doubt'][Math.floor(hash(i * 9.3) * 3)], v: .45 }); return; }
    if (k !== 'calm') o.push({ a: Math.max(0, q.start - .12), b: i === D.sentences.length - 1 ? D.dur : Math.max(q.end, q.start + .9), k, v: k === 'surprise' ? .95 : .85 });
  }); return o;
}

// D: { scenes, A (voice), dur, chars, bds(Map id->{tex,avg}), format, both, grade }
export function frame(D, t, W, H) {
  const S = D.scenes; let i = S.findIndex(s => t < s.end); if (i < 0) i = S.length - 1; const s = S[i], lt = t - s.start, L = s.end - s.start, B = D.bds.get(s.bd);
  const k = sm(0, 1, lt / L), zoom = s.push > 0 ? mix(1, 1.055, k) : mix(1.055, 1, k), end = D.voiceEnd;
  const F = { w: W, h: H, t, chars: [], scene: s, index: i, grade: GRADES[D.grade] || {}, clear: [.05, .04, .04] };
  F.fade = Math.min(sm(0, .22, t), 1 - sm(D.dur - .75, D.dur - .08, t));
  const im = D.char.poses[s.pose] || D.char.poses[0];
  if (im && im.tex) {
    const e = { smile: 0, furrow: 0, squint: 0, browL: 0, browR: 0, startle: 0, sneer: 0, ear: 0, pitch: 0, yaw: 0, tilt: 0 };
    for (const r of D.reacts || []) { if (t < r.a - .1 || t > r.b + .6) continue; const v = r.v * sm(r.a, r.a + .28, t) * (1 - sm(r.b - .05, r.b + .5, t)) * (.86 + .14 * Math.sin(t * 2.1 + r.a)), f = REACTS[r.k].f; for (const z in f) e[z] += f[z] * v; }
    const live = t <= end + .1 ? 1 : 0, jaw = live * at(D.A.jaw, t + .035) * (D.mouth ?? 1), wide = live * at(D.A.wide, t + .035), em = live * at(D.A.emph, t + .02), sp = live * at(D.A.loud, t), sd = (s.seed || 0) % 100, act = .45 + .55 * sp;
    let [sc, cx, cy] = placeFor(im, s.shot, W, H); const asp = im.tex.w / im.tex.h, piv = im.rig.nose; cx += piv[0] * sc * (1 - zoom); cy += piv[1] * sc * (1 - zoom); sc *= zoom; if (sc * asp >= W) cx = clamp(cx, W - sc * asp, 0); if (cy + sc < H) cy = H - sc;
    const nod = t > end ? .55 * Math.exp(-(((t - end - .7) / .26) ** 2)) : 0, look = Math.floor(t / 1.7 + sd), g0 = hash(look + sd), g1 = hash(look + sd + 9), se = sm(0, .06, (t / 1.7 + sd) % 1), p = POSES[s.pose].p;
    const flick = Math.max(0, 1 - Math.abs((t % 5.3) - 2.2 - hash(Math.floor(t / 5.3)) * 1.4) / .13), side = hash(Math.floor(t / 5.3) + 5) > .5;
    const pop = clamp(em * 1.5 - .25, 0, .8);
    F.chars.push({ tex: im.tex, rig: im.rig, place: [sc, cx, cy, .0028 * drift(t * .7, sd)], feather: W > H * 1.2 ? .05 : 0,
      head: [.015 * drift(t, sd + 1) * act + .012 * em + e.tilt, .32 * drift(t * .8, sd + 4) * act + e.yaw, p.pitch + .2 * drift(t * .9, sd + 7) + .55 * em + nod + e.pitch, .03 * em + .01 * drift(t * 1.1, sd)],
      breath: Math.sin(t * 1.55 + sd) * .5 + .5, jaw, wide: wide * (1 - .4 * Math.max(0, e.smile)) + .35 * e.smile * Math.min(1, jaw * 3), blink: clamp(Math.max(.03, blinkAt(t, sd, [s.start + .06, end + 1.0].filter(x => x > .3))) - .0, 0, 1),
      browL: e.browL + pop * .5, browR: e.browR + pop * .5, furrow: e.furrow, squint: clamp(e.squint + .12 * sp, 0, 1), smile: e.smile, sneer: e.sneer + .25 * pop, startle: e.startle, ears: [(e.ear * .6 + (side ? flick : 0)), (e.ear * .6 + (side ? 0 : flick))],
      gaze: [(g0 > .74 ? (g1 - .5) * 1.0 : (g1 - .5) * .22) * se, (g0 - .5) * .2], tint: (B ? B.tint : [1, 1, 1]).map(x => x * 1.2), rim: B ? B.rim : [0, 0, 0], shade: .9 });
  }
  if (B && B.tex) F.bg = { tex: B.tex, zoom: 1.05 * (1 + (zoom - 1) * .45), blur: B.soft ? 5 : D.blur ?? 15, dim: .94, pan: [.008 * drift(t * .3, i), .006 * drift(t * .27, i + 3)] };
  if (D.sign && B && !B.noSign) F.sign = { tex: D.sign, w: W * (H > W ? .5 : .26), y: H * (H > W ? .135 : .12) };
  return F;
}

export function colourOf(canvas) { // pull a light tint and an edge light from a backdrop
  const c = document.createElement('canvas'); c.width = c.height = 12; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(canvas, 0, 0, 12, 12); const d = g.getImageData(0, 0, 12, 12).data; const a = [0, 0, 0], h = [0, 0, 0]; let hw = 0;
  for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 765, w = l * l * l; hw += w; for (let k = 0; k < 3; k++) { a[k] += d[i + k] / 255 / 144; h[k] += d[i + k] / 255 * w; } }
  const m = (a[0] + a[1] + a[2]) / 3 + 1e-3, lum = clamp(.86 + m * .28, .84, 1.05); return { tint: a.map(x => lum * mix(1, clamp(x / m, .6, 1.5), .17)), rim: h.map(x => x / (hw + 1e-6) * .34) };
}

// ---- lettering drawn over the picture
const capFont = px => `800 ${px}px "Anek", "Anek Tamil", sans-serif`;
export function captionGroups(words, W, H) {
  const max = H > W ? 17 : 30, out = []; let c = []; const flush = () => { if (c.length) out.push({ start: c[0].start, end: c[c.length - 1].end, words: c }); c = []; };
  for (const w of words || []) { const len = c.reduce((s, q) => s + q.text.length + 1, 0); if (c.length && (len + w.text.length > max || w.start - c[c.length - 1].end > .45 || /[.!?,;:…]$/.test(c[c.length - 1].text) && len > max * .45 || /[.!?…]$/.test(c[c.length - 1].text))) flush(); c.push(w); } flush();
  out.forEach((g, i) => { const n = out[i + 1]; g.off = n ? Math.min(n.start, g.end + .5) : g.end + .5; }); return out;
}
export function overlay(g, D, t, W, H) {
  const u = Math.min(W, H) / 1080;
  if (D.captions && D.groups) {
    const q = D.groups.find(q => t >= q.start - .04 && t < q.off); if (q) {
      let px = (H > W ? 84 : 64) * u; g.save(); g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round'; if ('fontStretch' in g) g.fontStretch = 'expanded'; g.font = capFont(px); let ws = q.words.map(w => g.measureText(w.text).width), sp = px * .26, tot = ws.reduce((a, b) => a + b, 0) + sp * (ws.length - 1); const mx = W * .88; if (tot > mx) { px *= mx / tot; g.font = capFont(px); ws = q.words.map(w => g.measureText(w.text).width); sp = px * .26; tot = ws.reduce((a, b) => a + b, 0) + sp * (ws.length - 1); }
      const pop = sm(-.04, .09, t - q.start), y = H * (H > W ? .755 : .885); g.translate(W / 2, y); g.scale(.9 + .1 * pop, .9 + .1 * pop); g.globalAlpha = pop * (D.dur - t < .8 ? 0 : 1); let x = -tot / 2;
      q.words.forEach((w, i) => { const on = t >= w.start - .03 && (i === q.words.length - 1 || t < q.words[i + 1].start - .03); g.strokeStyle = 'rgba(8,10,20,.92)'; g.lineWidth = px * .2; g.strokeText(w.text, x, 0); g.fillStyle = on ? D.capColor || '#ffd23f' : '#fff'; g.fillText(w.text, x, 0); x += ws[i] + sp; }); g.restore();
    }
  }
  if (D.endText) { const a = sm(D.voiceEnd + .25, D.voiceEnd + .85, t) * (1 - sm(D.dur - .7, D.dur - .1, t)); if (a > 0) { g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.textBaseline = 'middle'; if ('fontStretch' in g) g.fontStretch = 'expanded'; let px = 76 * u; g.font = capFont(px); const w = g.measureText(D.endText).width; if (w > W * .86) { px *= W * .86 / w; g.font = capFont(px); } const y = H * (H > W ? .755 : .87) + (1 - a) * 18 * u; g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 26 * u; g.fillStyle = '#fff'; g.fillText(D.endText, W / 2, y); g.restore(); } }
}
export function signTexture(text) { const c = document.createElement('canvas'); c.width = 1024; c.height = 200; const g = c.getContext('2d'); if ('fontStretch' in g) g.fontStretch = 'expanded'; let px = 118; g.font = capFont(px); const w = g.measureText(text).width; if (w > 900) { px *= 900 / w; g.font = capFont(px); } g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#ff9d4a'; for (const [b, col] of [[46, 'rgba(255,170,90,.55)'], [18, 'rgba(255,205,140,.9)'], [5, '#fff6e2']]) { g.shadowBlur = b; g.fillStyle = col; g.fillText(text, 512, 104); } return c; }
