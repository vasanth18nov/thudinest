// Turns a voiceover into mouth shapes, pauses and timed words.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const FPS = 100;

export async function decode(arrayBuffer) {
  const C = window.AudioContext || window.webkitAudioContext, ctx = new C();
  try { return await ctx.decodeAudioData(arrayBuffer); } finally { ctx.close(); }
}
export async function mono16k(buf) {
  const n = Math.max(1, Math.ceil(buf.duration * 16000)), o = new OfflineAudioContext(1, n, 16000), s = o.createBufferSource();
  s.buffer = buf; s.connect(o.destination); s.start(); return (await o.startRendering()).getChannelData(0);
}
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let l = 2; l <= n; l <<= 1) {
    const a = -2 * Math.PI / l, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += l) { let cr = 1, ci = 0; for (let k = 0; k < l / 2; k++) { const p = i + k, q = p + l / 2, xr = re[q] * cr - im[q] * ci, xi = re[q] * ci + im[q] * cr; re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
  }
}
const pct = (a, p) => { const s = Float32Array.from(a).sort(); return s[Math.floor(clamp(p) * (s.length - 1))] || 0; };
function box(a, r) { const n = a.length, o = new Float32Array(n); let s = 0; for (let i = -r; i < n; i++) { if (i + r < n) s += a[i + r]; if (i - r - 1 >= 0) s -= a[i - r - 1]; if (i >= 0) o[i] = s / (Math.min(n - 1, i + r) - Math.max(0, i - r) + 1); } return o; }

export async function analyse(pcm) {
  const N = 512, hop = 160, n = Math.max(1, Math.floor(pcm.length / hop)), db = new Float32Array(n), op = new Float32Array(n), wd = new Float32Array(n), hiss = new Float32Array(n);
  const win = Float32Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N)), re = new Float32Array(N), im = new Float32Array(N);
  const band = (a, b) => { let s = 0; for (let k = Math.round(a / 31.25); k < Math.round(b / 31.25); k++) s += re[k] * re[k] + im[k] * im[k]; return s; };
  for (let i = 0; i < n; i++) {
    const o = i * hop - N / 2 + hop / 2;
    for (let k = 0; k < N; k++) { re[k] = (pcm[o + k] || 0) * win[k]; im[k] = 0; } fft(re, im);
    const lo = band(120, 420), m1 = band(480, 1050), m2 = band(1600, 3000), hi = band(3800, 7800), all = lo + m1 + m2 + hi + 1e-9;
    db[i] = 10 * Math.log10(all); op[i] = m1 / (lo + m1 + 1e-9); wd[i] = Math.log((m2 + 1e-7) / (m1 + 1e-7)); hiss[i] = hi / all;
    if (i % 3000 === 2999) await new Promise(r => setTimeout(r));
  }
  const ref = pct(db, .95), floor = Math.max(pct(db, .05) + 6, ref - 32), nrm = db.map(d => clamp((d - floor) / (ref - 4 - floor)));
  const voiced = nrm.map(x => x > .16 ? 1 : 0); // close small gaps, drop clicks
  const runs = v => { const r = []; let s = 0; for (let i = 1; i <= n; i++) if (i === n || v[i] !== v[s]) { r.push([s, i, v[s]]); s = i; } return r; };
  for (const [a, b, v] of runs(voiced)) if (!v && b - a < 16 && a > 0 && b < n) voiced.fill(1, a, b);
  for (const [a, b, v] of runs(voiced)) if (v && b - a < 6) voiced.fill(0, a, b);
  const speech = runs(voiced).filter(r => r[2]).map(r => [r[0] / FPS, r[1] / FPS]);
  const act = [...wd].filter((_, i) => voiced[i]), w0 = pct(act, .15), w1 = pct(act, .85);
  let jaw = new Float32Array(n), wide = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const s = clamp((hiss[i] - .35) / .4);
    jaw[i] = voiced[i] ? Math.pow(nrm[i], 1.25) * (.42 + .75 * op[i]) * (1 - .72 * s) : 0;
    wide[i] = voiced[i] ? clamp((wd[i] - w0) / (w1 - w0 + 1e-6)) * 2 - 1 : 0;
  }
  const jt = Math.max(.25, pct([...jaw].filter(x => x > .05), .93)); jaw = jaw.map(x => clamp(x / jt) * .92);
  // quick to open, slower to close
  let y = 0; for (let i = 0; i < n; i++) { const x = jaw[i]; y += (x - y) * (x > y ? .42 : .24); jaw[i] = y; } wide = box(wide, 4);
  const loud = box(nrm, 12), slow = box(nrm, 70), emph = loud.map((x, i) => clamp((x - slow[i]) * 2.2, -1, 1));
  const peaks = Array.from({ length: 900 }, (_, i) => { const a = Math.floor(i / 900 * pcm.length), b = Math.max(a + 1, Math.floor((i + 1) / 900 * pcm.length)); let m = 0; for (let k = a; k < b; k += 7) m = Math.max(m, Math.abs(pcm[k])); return m; });
  return { n, jaw, wide, loud, emph, speech, peaks, base: { jaw: jaw.slice(), wide: wide.slice() }, duration: pcm.length / 16000 };
}

// Letters sharpen the mouth: lips meet on m b p, round on o u w, spread on ee i s.
export function applyWords(A, words) {
  A.jaw.set(A.base.jaw); A.wide.set(A.base.wide);
  for (const w of words || []) {
    const L = [...w.text.toLowerCase().replace(/[^\p{L}\p{M}]/gu, '')]; if (!L.length) continue; const d = (w.end - w.start) / L.length;
    L.forEach((c, i) => {
      const at = w.start + (i + .5) * d, close = 'mbpமபப்ம்'.includes(c) && c !== '்', lab = 'fv'.includes(c), rnd = 'ouwஒஓஉஊவ'.includes(c), spr = 'eiyzsஇஈஎஏ'.includes(c);
      if (!(close || lab || rnd || spr)) return; const s = clamp(d * .55, .028, .05), a = Math.max(0, Math.round((at - .13) * FPS)), b = Math.min(A.n - 1, Math.round((at + .13) * FPS));
      for (let k = a; k <= b; k++) { const g = Math.exp(-(((k / FPS - at) / s) ** 2)); if (close) A.jaw[k] *= 1 - .92 * g; if (lab) A.jaw[k] *= 1 - .6 * g; if (rnd) A.wide[k] += (-1 - A.wide[k]) * g * .7; if (spr) A.wide[k] += (1 - A.wide[k]) * g * .5; }
    });
  }
}
export const at = (a, t) => { const x = t * FPS; if (x < 0 || x >= a.length - 1) return 0; const i = Math.floor(x), f = x - i; return a[i] * (1 - f) + a[i + 1] * f; };

const syl = w => Math.max(1, (w.toLowerCase().match(/[aeiouy]+|[\u0B85-\u0BB9](?!\u0BCD)|\d/g) || []).length) + w.length * .08;
const key = w => w.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
export function scriptWords(script) {
  // "Tiger: hello" sets who speaks
  const out = []; let who = null;
  for (const line of script.replace(/<[^>]+>|\[[^\]]*\]|\([^)]*\)/g, ' ').split(/\n+/)) {
    let l = line.trim(); const m = l.match(/^([\p{L}\p{M} ]{2,18}):\s+(.*)$/u); if (m && m[1].trim().split(' ').length <= 2) { who = m[1].trim().toLowerCase(); l = m[2]; }
    const ws = l.split(/\s+/).filter(w => key(w)); ws.forEach((w, i) => out.push({ text: w, who, stop: /[.!?…।]["'”’)]*$/.test(w) || i === ws.length - 1 }));
  }
  return out;
}
// Fit a pasted script to the recording, using heard words as anchors when there are any.
export function alignScript(script, A, heard) {
  const W = scriptWords(script); if (!W.length) return [];
  const sp = A.speech.length ? A.speech : [[0, A.duration]];
  const spread = (list, a, b) => { // place words in the voiced time between a and b
    const seg = sp.map(([x, y]) => [Math.max(x, a), Math.min(y, b)]).filter(([x, y]) => y - x > .02); if (!seg.length) seg.push([a, Math.max(b, a + .05)]);
    const total = seg.reduce((s, q) => s + q[1] - q[0], 0), wt = list.reduce((s, w) => s + syl(w.text), 0); let c = 0;
    const loc = v => { for (const [x, y] of seg) { if (v <= y - x + 1e-6) return x + v; v -= y - x; } return seg[seg.length - 1][1]; };
    for (const w of list) { w.start = loc(c / wt * total + 1e-4); c += syl(w.text); w.end = Math.max(w.start + .05, loc(c / wt * total)); if (w.end - w.start > 1.4) w.end = w.start + 1.4; }
  };
  if (heard && heard.length > 3) {
    const n = W.length, m = heard.length, D = Array.from({ length: n + 1 }, () => new Float32Array(m + 1));
    const sim = (a, b) => { a = key(a); b = key(b); if (a === b) return 2; if (a.length > 3 && b.length > 3 && a.slice(0, 4) === b.slice(0, 4)) return 1; return -1; };
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) if (i || j) D[i][j] = Math.max(i && j ? D[i - 1][j - 1] + sim(W[i - 1].text, heard[j - 1].text) : -1e9, i ? D[i - 1][j] - .6 : -1e9, j ? D[i][j - 1] - .6 : -1e9);
    let i = n, j = m; const hit = [];
    while (i && j) { const s = sim(W[i - 1].text, heard[j - 1].text); if (Math.abs(D[i][j] - (D[i - 1][j - 1] + s)) < 1e-4) { if (s > 0) hit.push([i - 1, j - 1]); i--; j--; } else if (Math.abs(D[i][j] - (D[i - 1][j] - .6)) < 1e-4) i--; else j--; }
    if (hit.length > n * .35) {
      hit.reverse(); for (const [a, b] of hit) { W[a].start = heard[b].start; W[a].end = heard[b].end; W[a].ok = 1; }
      for (let a = 0; a < n;) { if (W[a].ok) { a++; continue; } let b = a; while (b < n && !W[b].ok) b++; spread(W.slice(a, b), a ? W[a - 1].end : sp[0][0], b < n ? W[b].start : sp[sp.length - 1][1]); a = b; }
      return W;
    }
  }
  // no transcript: give every sentence its share, then pull its end to the nearest pause
  const S = []; let cur = []; for (const w of W) { cur.push(w); if (w.stop) { S.push(cur); cur = []; } } if (cur.length) S.push(cur);
  spread(W, sp[0][0], sp[sp.length - 1][1]); let from = sp[0][0]; const gaps = sp.slice(1).map((s, i) => [sp[i][1], s[0]]).filter(g => g[1] - g[0] > .14);
  S.forEach((s, i) => {
    let end = s[s.length - 1].end; const g = i < S.length - 1 ? gaps.filter(g => g[0] > from + .3).map(g => [Math.abs(g[0] - end) - (g[1] - g[0]) * 1.2, g]).sort((a, b) => a[0] - b[0])[0] : null;
    let next = end; if (g && Math.abs(g[1][0] - end) < 1.5) { end = g[1][0]; next = g[1][1]; } if (i === S.length - 1) end = sp[sp.length - 1][1];
    spread(s, from, Math.max(end, from + .2)); from = next; if (i < S.length - 1) spread(S.slice(i + 1).flat(), from, sp[sp.length - 1][1]);
  });
  return W;
}
export function toSentences(words, A) {
  if (!words || !words.length) { // only the sound to go on: split at real pauses
    const o = []; for (const [a, b] of A.speech) { const l = o[o.length - 1]; if (l && a - l.end < .38) l.end = b; else o.push({ start: a, end: b, text: '', words: [] }); }
    return o.length ? o : [{ start: 0, end: A.duration, text: '', words: [] }];
  }
  const o = []; let c = [];
  const flush = () => { if (c.length) o.push({ start: c[0].start, end: c[c.length - 1].end, text: c.map(w => w.text).join(' '), words: c, who: c[0].who }); c = []; };
  words.forEach((w, i) => { c.push(w); const nx = words[i + 1]; if (!nx || w.stop || /[.!?…।]["'”’)]*$/.test(w.text) || nx.start - w.end > .62 || (nx.who || null) !== (w.who || null)) flush(); }); flush(); return o;
}
