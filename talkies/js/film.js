// The filmed tiger: real footage, played along a smooth path so his gestures follow the words.
import { at } from './voice.js?v=5';
import { GRADES, REACTS } from './director.js?v=8';
const FPS = 24, HI = 1280, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const B = s => 10 + s - 5.5; // seconds in the second clip, which is stored after the first
export const MOVES = {
  calm: { name: 'Sitting calmly', zones: [[8.4, 9.9], [.05, 1.05], [B(7.7), B(9)]] },
  think: { name: 'Hand on chin', pre: [.05, .95], enter: [.95, 1.95], hold: [1.95, 2.85], leave: [2.85, 3.6], post: [3.5, 4.2] },
  steeple: { name: 'Fingers together', pre: [3.5, 4.15], enter: [4.15, 5.05], hold: [5.05, 6.2], leave: [6.2, 8.4], post: [8.4, 9.9] },
  tilt: { name: 'Head tilt', pre: [8.5, 9.9], enter: [8.5, 7.5], hold: [7.05, 7.5], leave: [7.5, 8.5], post: [8.5, 9.9] },
  temple: { name: 'Finger to temple', pre: [B(7.6), B(9)], enter: [B(7.6), B(6.6)], hold: [B(5.95), B(6.6)], leave: [B(6.6), B(7.6)], post: [B(7.6), B(9)] },
};
const HAND = u => sm(1.45, 1.7, u) * (1 - sm(2.95, 3.15, u)); // his hand covers the chin here

// ---------- which gesture goes with which words
const FROM_POSE = { 0: 'calm', 3: 'calm', 4: 'calm', 18: 'calm', 2: 'think', 13: 'think', 14: 'think', 5: 'steeple', 19: 'steeple', 12: 'temple', 16: 'tilt', 17: 'tilt' };
export function direct(scenes, seed = 3) {
  let unknown = false, since = 9, last = null; const n = scenes.length;
  scenes.forEach((s, i) => {
    const t = s.text || '', end = i === n - 1, len = s.end - s.start; let g = null; const ask = s.ask || {};
    if (ask.pose != null) { g = FROM_POSE[ask.pose]; if (!g) unknown = true; } else if (ask.likes != null && !FROM_POSE[ask.likes]) unknown = true;
    if (!g) {
      const w = []; if (FROM_POSE[ask.likes] && FROM_POSE[ask.likes] !== 'calm') w.push(FROM_POSE[ask.likes]); if (/\?/.test(t) || /\b(why|how|wonder|think|question|perhaps|maybe)\b/i.test(t)) w.push('think', 'tilt'); if (/\b(remember|brain|mind|idea|secret|know|learn|memory|smart|focus|clever)\b/i.test(t)) w.push('temple'); if (/\b(because|reason|means|first|second|third|percent|exactly|plan|business|money|work|rule|\d+)\b/i.test(t)) w.push('steeple'); if (/^(but|however|well|sure|honestly|so)\b/i.test(t) || /\b(you|friend|listen|look)\b/i.test(t)) w.push('tilt', 'steeple');
      const turn = ['steeple', 'think', 'temple', 'tilt'], k = Math.floor(hash(seed + i) * 4); w.push(...turn.slice(k), ...turn.slice(0, k));
      g = FROM_POSE[ask.likes] === 'calm' || i === 0 || end || since < 1 || len < 1.6 || (w.length === 4 && ask.likes == null && hash(seed + i * 3.3) < .3) ? 'calm' : w.find(x => x !== last || x === FROM_POSE[ask.likes]);
    }
    s.move = g; if (g === 'calm') since++; else { since = 0; last = g; }
  });
  // one camera distance per take, and a new distance at every cut
  let k = -1; const order = ['medium', 'wide', 'close', 'wide']; takes(scenes, 1e9, true).forEach(T => { k++; T.list.forEach(s => { if (!s.ask?.shot) s.shot = order[k % 4]; }); }); return unknown;
}
// A take runs without a cut: calm, then one gesture, then calm again.
export function takes(scenes, dur, plan) {
  const o = []; for (const s of scenes) {
    const g = s.move || 'calm', c = o[o.length - 1], quiet = g === 'calm';
    if (c && (plan ? !s.ask?.shot || s.ask.shot === c.list[0].ask?.shot : s.shot === c.shot) && s.start - c.start < 13 && (quiet || !c.move || (g === c.move && !c.done))) { if (!quiet && !c.move) { c.move = g; c.a = s.start; } if (!quiet) c.b = s.end; else if (c.move) c.done = true; c.list.push(s); }
    else o.push({ shot: s.shot, start: s.start, move: quiet ? null : g, a: s.start, b: s.end, list: [s] });
  }
  o.forEach((c, i) => { c.end = i < o.length - 1 ? o[i + 1].start : dur; const p = o[i - 1]; c.nudge = p && p.shot === c.shot && p.nudge === 1 ? 1.1 : 1; }); return o;
}

// ---------- the path through the footage, forwards and backwards, always easing at the turns
function wander(t, u, z, end, v, seed) { // drift about inside a stretch until `end`
  const k = []; let i = 0, up = u - z[0] < (z[1] - z[0]) / 2; while (t < end) { const w = z[1] - z[0], e = up ? z[1] - w * .16 * hash(seed + i) : z[0] + w * .16 * hash(seed + i); t += Math.max(.5, Math.abs(e - u) / (v * (.85 + .3 * hash(seed + i * 2 + 1)))); u = e; k.push([t, u]); up = !up; i++; } return k;
}
function between(t, u, z, end, to, v) { // the same, but arriving at one exact place on time
  const L = end - t, w = z[1] - z[0], k = [], same = Math.abs(to - u) < w * .3; let n = Math.round(L * v / w); n = same ? Math.max(2, n + n % 2) : Math.max(1, n % 2 ? n : n + 1); const other = same ? (u - z[0] < w / 2 ? u + Math.min(w, L * v / n) : u - Math.min(w, L * v / n)) : u;
  for (let i = 1; i <= n; i++) k.push([t + L * i / n, i === n ? to : same ? (i % 2 ? other : u) : (i % 2 ? to : u)]); return k;
}
function route(T, last, seed) {
  const t0 = T.start, t1 = T.end; if (!T.move) { const z = T.zone, u = z[0] + (z[1] - z[0]) * (hash(seed) > .5 ? .9 : .1); return [[t0, u], ...wander(t0, u, z, t1, .72, seed)]; }
  const M = MOVES[T.move], tin = Math.abs(M.enter[1] - M.enter[0]) / .84, out = Math.abs(M.leave[1] - M.leave[0]) / .84, h = M.hold; let K = [], a = T.a - .1;
  if (a - t0 > .5) { K = wander(0, M.enter[0], M.pre, a - t0, .72, seed).map(([t, u]) => [a - t, u]).reverse(); K.push([a, M.enter[0]]); } else { a = t0; if (t1 - t0 > 2.6) K = [[t0, M.enter[0]]]; }
  let x = K.length ? a + tin : t0; const from = K.length ? M.enter[1] : h[0] + (h[1] - h[0]) * .2; K.push([x, from]);
  let stop = Math.min(T.b, x + 7); if (last) stop = Math.min(stop, t1 - out - .9); if (T.b >= t1 - .05 && !last && T.b - x <= 7) K.push(...wander(x, from, h, t1, .5, seed + 5));
  else { stop = Math.max(stop - .2, x + .9); K.push(...between(x, from, h, stop, M.leave[0], .5)); K.push([stop + out, M.leave[1]]); K.push(...wander(stop + out, M.leave[1], M.post, t1, .72, seed + 9)); }
  return K;
}
function curve(K) { // smooth and never overshooting
  const n = K.length; if (n < 2) return () => K[0][1]; const d = [], m = new Array(n).fill(0); for (let i = 0; i < n - 1; i++) d.push((K[i + 1][1] - K[i][1]) / (K[i + 1][0] - K[i][0])); for (let i = 1; i < n - 1; i++) if (d[i - 1] * d[i] > 0) { const a = K[i][0] - K[i - 1][0], b = K[i + 1][0] - K[i][0]; m[i] = 3 * (a + b) / ((2 * b + a) / d[i - 1] + (b + 2 * a) / d[i]); }
  m[0] = K[1][0] - K[0][0] > .1 ? d[0] * .6 : 0; return t => { let i = 0; while (i < n - 2 && t > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], s = clamp((t - K[i][0]) / h), q = s * s, c = q * s; return (2 * c - 3 * q + 1) * K[i][1] + (c - 2 * q + s) * h * m[i] + (3 * q - 2 * c) * K[i + 1][1] + (c - q) * h * m[i + 1]; };
}
export function prepare(D) { // called whenever the scenes change
  const L = takes(D.scenes, D.dur); let z = 1; L.forEach((T, i) => { if (!T.move) { T.zone = MOVES.calm.zones[z % 3]; z++; } if (i === L.length - 1 && !T.move) T.zone = MOVES.calm.zones[0]; T.at = curve(route(T, i === L.length - 1, i * 17.3 + 4)); }); D.takes = L; return D;
}
const takeAt = (D, t) => { let T = D.takes[0]; for (const x of D.takes) if (x.start <= t) T = x; return T; };
const spot = (R, T, t) => { const x = clamp(T.at(t) * FPS, 0, R.n - 1.001); let i = Math.floor(x), f = x - i; if (f > .88) { i++; f = 0; } else if (f < .12) f = 0; return { u: x / FPS, i, f }; };
export const framesAt = (D, t) => { const s = spot(D.reel, takeAt(D, t), t); return s.f ? [s.i, s.i + 1] : [s.i]; };

// ---------- the footage itself: small packs of pictures, unpacked just ahead of the moment
export class Reel {
  constructor(E, small, url) { this.E = E; this.cap = small ? 12 : 22; this.url = url; this.tex = new Map(); this.busy = new Map(); this.packs = new Map(); this.keepers = new Set(); this.onframe = null; }
  async open() {
    const J = this.J = await (await fetch(this.url + 'film.json?v=2')).json(); this.n = J.size.length; this.plates = [];
    for (const p of J.plates) { const b = await this.pic(await (await fetch(this.url + p)).blob()); this.plates.push({ ...this.E.texture(b), crop: [0, 0, .5625, 1] }); b.close?.(); } return this;
  }
  pic(blob) { return createImageBitmap(blob); }
  pack(i) { let p = this.packs.get(i); if (!p) { p = fetch(this.url + this.J.packs[i]).then(r => { if (!r.ok) throw new Error('A piece of the film did not load. Check your connection.'); return r.arrayBuffer(); }).catch(e => { this.packs.delete(i); throw e; }); this.packs.set(i, p); } return p; }
  async all(tell) { for (let i = 0; i < this.J.packs.length; i++) { await this.pack(i); tell?.((i + 1) / this.J.packs.length); } }
  get(k) { // starts unpacking picture k if it is not ready
    if (this.tex.has(k)) { const t = this.tex.get(k); this.tex.delete(k); this.tex.set(k, t); return Promise.resolve(); } if (this.busy.has(k)) return this.busy.get(k);
    const p = (async () => { const per = this.J.per, i = Math.floor(k / per), buf = await this.pack(i); let o = 0; for (let j = i * per; j < k; j++) o += this.J.size[j]; const b = await this.pic(new Blob([new Uint8Array(buf, o, this.J.size[k])], { type: 'image/webp' })); this.put(k, b); b.close?.(); })().finally(() => this.busy.delete(k)); this.busy.set(k, p); return p;
  }
  put(k, bmp) {
    let t = null; if (this.tex.size >= this.cap) { for (const o of this.tex.keys()) if (!this.keepers.has(o)) { t = this.tex.get(o); this.tex.delete(o); break; } }
    if (t) { const gl = this.E.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, bmp); gl.generateMipmap(gl.TEXTURE_2D); } else t = this.E.texture(bmp);
    this.tex.set(k, t); this.onframe?.(k);
  }
  want(ks) { this.keepers = new Set(ks.slice(0, this.cap - 2)); for (const k of this.keepers) { if (this.busy.size > 5 && !this.tex.has(k)) break; this.get(k).catch(() => { }); } }
  need(ks) { this.keepers = new Set([...ks, ...this.keepers].slice(0, this.cap - 2)); return Promise.all(ks.map(k => this.get(k))); }
  near(k) { if (this.tex.has(k)) return k; let b = null, d = 40; for (const o of this.tex.keys()) if (Math.abs(o - k) < d && (o < 240) === (k < 240)) { d = Math.abs(o - k); b = o; } return b; }
  marks(k, f) { const a = this.J.marks[k], b = this.J.marks[f ? k + 1 : k], o = {}; this.J.names.forEach((n, i) => o[n] = [(a[i * 2] * (1 - f) + b[i * 2] * f) / 10 / HI, (a[i * 2 + 1] * (1 - f) + b[i * 2 + 1] * f) / 10 / HI]); return o; }
}
export function ahead(D, t, span = .5) { const s = new Set(); for (let x = 0; x <= span; x += 1 / 48) { const q = t + x; if (q < D.dur) framesAt(D, q).forEach(k => s.add(k)); } return [...s]; }

// real footage already has its own light, so the looks are applied at half strength
const soften = (g = {}) => { const h = v => (v || [1, 1, 1]).map(x => 1 + (x - 1) * .5); return { vig: .1 + (g.vig || 0) * .25, con: 1.02 + ((g.con || 1) - 1) * .5, sat: 1.02 + ((g.sat || 1) - 1) * .7, lo: h(g.lo), hi: h(g.hi), grain: .022 }; };
const FACE = [.297, .335], ASP = .5625;
function placeFor(shot, nudge, W, H) {
  const port = H > W * 1.2, land = W > H * 1.2, s = (port ? H * { wide: 1, medium: 1.17, close: 1.4 }[shot] : land ? H * { wide: 1.72, medium: 2, close: 2.3 }[shot] : W / ASP * { wide: 1, medium: 1.12, close: 1.28 }[shot]) * nudge, w = s * ASP;
  const cx = w >= W ? clamp(W * .5 - s * (FACE[0] + ASP / 2) / 2, W - w, 0) : (W - w) / 2; return [s, cx, clamp(H * (port ? { wide: .335, medium: .365, close: .4 }[shot] : { wide: .4, medium: .42, close: .44 }[shot]) - s * FACE[1], H - s, 0), 0];
}
export function frame(D, t, W, H) {
  const S = D.scenes; let i = S.findIndex(s => t < s.end); if (i < 0) i = S.length - 1; const T = takeAt(D, t), R = D.reel, q = spot(R, T, t), end = D.voiceEnd, land = W > H * 1.2;
  const F = { w: W, h: H, t, chars: [], scene: S[i], index: i, grade: soften(GRADES[D.grade]), clear: [.03, .02, .02] }; F.fade = Math.min(sm(0, .22, t), 1 - sm(D.dur - .75, D.dur - .08, t));
  let a = q.i, f = q.f; if (!R.tex.has(a) || (f && !R.tex.has(a + 1))) { a = R.near(Math.round(q.i + q.f)); f = 0; F.late = true; } if (a == null) { F.empty = true; return F; }
  const g1 = a >= 240 ? 1 : 0, Y = R.J.band, head = { t: R.tex.get(a).t, b: f ? R.tex.get(a + 1).t : null, mix: f, crop: [0, Y[0] / HI, ASP, (Y[1] - Y[0]) / HI] }, hand = HAND(q.u) * (1 - g1);
  const e = { smile: 0, furrow: 0, squint: 0, browL: 0, browR: 0, startle: 0, sneer: 0, ear: 0 };
  for (const r of D.reacts || []) { if (t < r.a - .1 || t > r.b + .6) continue; const v = .72 * r.v * sm(r.a, r.a + .32, t) * (1 - sm(r.b - .05, r.b + .5, t)), z = REACTS[r.k].f; for (const k in e) e[k] += (z[k] || 0) * v; }
  const live = t <= end + .1 ? 1 : 0, jaw = live * at(D.A.jaw, t + .035) * (D.mouth ?? 1), wide = live * at(D.A.wide, t + .035), pop = clamp(live * at(D.A.emph, t + .02) * 1.5 - .25, 0, .8);
  F.chars.push({ asp: ASP, film: R.plates[g1], layers: { head }, rig: { ...R.marks(a, f), eyeSize: 18 / HI, teeth: 1, open: .66 }, place: placeFor(T.shot, T.nudge, W, H), feather: land ? .13 : 0, over: hand > .02 ? 0 : 1, jaw: jaw * (1 - .45 * hand), wide: wide * (1 - .4 * Math.max(0, e.smile)) + .3 * e.smile * Math.min(1, jaw * 3),
    browL: e.browL + pop * .45, browR: e.browR + pop * .45, furrow: e.furrow, squint: clamp(e.squint), smile: e.smile * (1 - .6 * hand), sneer: e.sneer, startle: e.startle * .7, ears: [e.ear * .45, e.ear * .45], shade: .9 });
  const b = D.bds.get('library'); if (land && b?.tex) F.bg = { tex: b.tex, zoom: 1.1, blur: 26, dim: .62, pan: [0, 0] };
  return F;
}
export function idle(D) { D.scenes = [['calm', 0, 5], ['think', 5, 9.5], ['calm', 9.5, 12], ['steeple', 12, 17], ['calm', 17, 26], ['tilt', 26, 29], ['calm', 29, 34]].map(([move, start, end]) => ({ move, start, end, shot: 'wide' })); D.dur = 34; prepare(D); D.dur = 1e9; return D; }
