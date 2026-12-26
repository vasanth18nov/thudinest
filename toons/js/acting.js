// Acting: poses, moods, walking and talking. Everything is a pure function of time, so any moment can be drawn on its own.
import { dims, joints, REST } from './actor.js?v=1';
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, { sin, cos, PI, abs, max, min, floor } = Math;
export const rnd = n => { const x = sin(n * 127.1 + 311.7) * 43758.5453; return x - floor(x); };
const smooth = u => { u = clamp(u); return u * u * (3 - 2 * u); };
const back = (u, s = 1.5) => { u = clamp(u) - 1; return 1 + (s + 1) * u * u * u + s * u * u; };
export { smooth, back, lerp, clamp };

// ---------- moods: the face, and how the body carries it
export const MOODS = {
  normal: { n: 'Normal', f: { smile: .3 }, talk: ['open', 'give', 'explain', 'rest'] },
  happy: { n: 'Happy', f: { smile: .85, browY: .35, lid2: .1 }, talk: ['open', 'welcome', 'chest', 'give'], bob: 1 },
  excited: { n: 'Excited', f: { smile: 1, browY: .9, pup: 1.18 }, talk: ['cheer', 'wow', 'pump', 'welcome'], bob: 2, fx: 'spark' },
  laugh: { n: 'Laughing', f: { smile: 1, eye: 'happy', browY: .5 }, talk: ['laugh', 'slap'], bob: 1.4, fx: 'haha' },
  love: { n: 'In love', f: { smile: .8, eye: 'heart', browY: .6, blush: 1 }, talk: ['clasp', 'chest'], bob: .6, fx: 'hearts' },
  proud: { n: 'Proud', f: { smile: .6, lid: .42, browS: 1, pitch: -.3 }, talk: ['hips', 'self', 'cross'] },
  naughty: { n: 'Naughty', f: { smile: .95, browA: .75, lid: .2, lid2: .18, tilt: .06 }, talk: ['rub', 'whisper', 'rub'] },
  think: { n: 'Thinking', f: { smile: -.1, browS: 1, gx: .45, gy: -.75, tilt: .09 }, talk: ['chin', 'explain', 'chin'], fx: 'dots' },
  confused: { n: 'Confused', f: { smile: -.4, browS: 1, browA: -.25, tilt: .15 }, talk: ['shrug', 'scratch', 'shrug'], fx: 'what' },
  shy: { n: 'Shy', f: { smile: .5, blush: 1, gy: .5, browA: -.3, tilt: .12, pitch: .15 }, talk: ['clasp', 'scratch'] },
  sad: { n: 'Sad', f: { smile: -.8, browA: -1, lid: .26, gy: .5, pitch: .3 }, talk: ['droop', 'chest', 'droop'], slow: 1 },
  cry: { n: 'Crying', f: { smile: -1, browA: -1, eye: 'squeeze', pitch: .1 }, talk: ['wipe', 'droop'], fx: 'tears', shiver: 1 },
  scared: { n: 'Scared', f: { smile: -.6, browY: 1, browA: -.8, pup: .55, grit: 1 }, talk: ['scared', 'fend'], fx: 'sweat', shiver: 2 },
  shocked: { n: 'Shocked', f: { smile: -.15, browY: 1.5, pup: .5, gape: .62 }, talk: ['headhold', 'wow', 'fend'], fx: 'bang' },
  angry: { n: 'Angry', f: { smile: -.8, browA: 1, lid: .16, lid2: .08, grit: 1 }, talk: ['fists', 'point', 'jab'], fx: 'steam', shiver: 1 },
  sleepy: { n: 'Sleepy', f: { smile: -.1, lid: .66, browY: -.4, tilt: .1, pitch: .2 }, talk: ['droop', 'rest', 'yawn'], slow: 1, fx: 'zzz' },
};

// ---------- poses. F is the hand on the side they face, B is the other hand.
// Hands are given in arm lengths from the shoulder, or as a place on the body such as 'chin'.
const P = {
  rest: () => ({ F: [.1, .97], B: [.1, .97] }),
  open: t => ({ F: [.62, .2 + sin(t * 2.1) * .05], fh: 'open', fa: -.5, B: [.12, .95], lean: .03 }),
  give: t => ({ F: [.6, .36], B: [.52, .42 + sin(t * 1.7) * .04], fh: 'flat', bh: 'flat', fa: -.35, ba: .35 }),
  explain: t => ({ F: [.28, -.12 + sin(t * 4) * .05], fh: 'point', fa: -.3, B: [.12, .95], lean: .04, tilt: .04 }),
  welcome: t => ({ F: [.86, -.12], B: [.86, -.05], fh: 'open', bh: 'open', lean: -.04, pitch: -.12 }),
  chest: () => ({ F: 'chest', fh: 'flat', B: [.14, .94], tilt: .05 }),
  self: () => ({ F: 'chest', fh: 'thumb', B: 'hip', bh: 'fist' }),
  point: () => ({ F: [.98, .06], fh: 'point', B: [.12, .95], lean: .09 }),
  jab: t => ({ F: [.72 + .2 * max(0, sin(t * 11)), .02], fh: 'point', B: 'hip', bh: 'fist', lean: .13 }),
  up: t => ({ F: [.56, -.74 + sin(t * 5) * .02], fh: 'point', B: 'hip', bh: 'fist', pitch: -.15 }),
  cheer: t => ({ F: [.62, -.78 + abs(sin(t * 7)) * .12], B: [.62, -.78 + abs(sin(t * 7)) * .12], fh: 'open', bh: 'open', jump: abs(sin(t * 7)) * 34, pitch: -.2 }),
  pump: t => ({ F: [.34, -.3 - max(0, sin(t * 9)) * .4], fh: 'fist', B: [.2, .62], bh: 'fist', jump: max(0, sin(t * 9)) * 16 }),
  wow: () => ({ F: [.72, -.34], B: [.72, -.34], fh: 'open', bh: 'open', hy: 8, lean: -.05 }),
  laugh: t => ({ F: 'belly', B: 'belly', fh: 'flat', bh: 'flat', lean: -.1 + sin(t * 15) * .018, pitch: -.36, hy: abs(sin(t * 15)) * 7, up: 10 + abs(sin(t * 15)) * 8 }),
  slap: t => ({ F: [.22, .82 + abs(sin(t * 9)) * .12], fh: 'flat', B: 'belly', bh: 'flat', lean: .2, bend: .3, hy: 26, pitch: .1, up: abs(sin(t * 14)) * 8 }),
  clasp: t => ({ F: 'palms', B: 'palms', fh: 'flat', bh: 'flat', tilt: .1 + sin(t * 2.4) * .05, hx: sin(t * 2.4) * 10 }),
  hips: () => ({ F: 'hip', B: 'hip', fh: 'fist', bh: 'fist', lean: -.03, up: 4 }),
  cross: () => ({ F: 'crossF', B: 'crossB', fh: 'fist', bh: 'fist', lean: -.04 }),
  rub: t => ({ F: ['chest', sin(t * 13) * .05], B: ['chest', -sin(t * 13) * .05], fh: 'flat', bh: 'flat', lean: .08, up: 12, pitch: .1 }),
  whisper: () => ({ F: 'mouth', fh: 'flat', B: [.14, .94], lean: .16 }),
  chin: () => ({ F: 'chin', fh: 'point', B: 'crossB', bh: 'fist' }),
  scratch: t => ({ F: ['temple', sin(t * 16) * .03], fh: 'claw', B: [.12, .95], tilt: .07 }),
  shrug: t => ({ F: [.66, .16], B: [.66, .16], fh: 'flat', bh: 'flat', fa: -.5, ba: .5, up: 22, tilt: .12, pitch: .05 }),
  droop: () => ({ F: [.05, .99], B: [.05, .99], lean: .07, bend: .2, pitch: .3, up: -10, hy: 6 }),
  wipe: t => ({ F: ['eye', sin(t * 6) * .05], fh: 'fist', B: [.08, .97], lean: .08, pitch: .28, up: 8 + abs(sin(t * 6)) * 6 }),
  scared: t => ({ F: 'cheek', B: 'cheek', fh: 'claw', bh: 'claw', lean: -.12, hy: 24, up: 16 }),
  fend: () => ({ F: [.62, -.06], B: [.56, .1], fh: 'open', bh: 'open', lean: -.16, hy: 16 }),
  headhold: () => ({ F: 'top', B: 'top', fh: 'open', bh: 'open', lean: -.03, hy: 8 }),
  fists: t => ({ F: [.2, .78], B: [.2, .78], fh: 'fist', bh: 'fist', lean: .12, up: 18, pitch: .06, hy: 6 }),
  facepalm: () => ({ F: 'brow', fh: 'flat', B: [.1, .96], pitch: .34, lean: .05 }),
  yawn: t => ({ F: 'mouth', fh: 'flat', B: [.52, -.62 + sin(t * 2) * .05], bh: 'fist', lean: -.08, pitch: -.3 }),
  wave: t => ({ F: [.56, -.62], fh: 'open', fa: sin(t * 11) * .42, B: [.12, .95], tilt: .05 }),
  vanakkam: () => ({ F: 'palms', B: 'palms', fh: 'flat', bh: 'flat', pitch: .34, lean: .07 }),
  clap: t => ({ F: ['clap', max(0, sin(t * 17)) * .17], B: ['clap', max(0, sin(t * 17)) * .17], fh: 'flat', bh: 'flat', up: 4 }),
  salute: () => ({ F: 'salute', fh: 'flat', B: [.06, .98], lean: -.03, pitch: -.1 }),
  flex: t => ({ F: [.48, -.32], B: [.48, -.32], fh: 'fist', bh: 'fist', fe: 1, be: 1, up: 8 + sin(t * 8) * 5, pitch: -.1 }),
  phone: () => ({ F: 'ear', fh: 'fist', B: [.3, .5], bh: 'open', tilt: .07 }),
  drink: t => { const u = smooth(clamp((sin(t * 1.5) + .2) * 1.6)); return { F: u > .5 ? 'sip' : [.3, .32], fh: 'fist', B: [.12, .95], pitch: -.24 * u, mix: 1 }; },
  hold: () => ({ F: [.36, .3], fh: 'fist', B: [.12, .95] }),
  show: t => ({ F: [.42, -.46 + sin(t * 2.4) * .03], fh: 'fist', B: [.42, -.46 + sin(t * 2.4) * .03], bh: 'fist' }),
  type: t => ({ F: [.06, .5 + max(0, sin(t * 21)) * .07], B: [.06, .5 + max(0, sin(t * 21 + PI)) * .07], fh: 'claw', bh: 'claw', lean: .1, pitch: .25 }),
  sleep: t => ({ F: [.06, .98], B: [.06, .98], tilt: .3 + sin(t * 1.4) * .05, pitch: .3, lean: .05, up: sin(t * 1.4) * 5 }),
  listen: () => ({ F: 'ear', fh: 'flat', B: [.12, .95], lean: .1, tilt: -.08 }),
  sneak: t => ({ F: [.3, .22 + sin(t * 7) * .08], B: [.3, .3 - sin(t * 7) * .08], fh: 'claw', bh: 'claw', lean: .2, hy: 40, up: 16 }),
  dance: t => { const b = t * PI * 2 * 1.9, k = floor(t * 1.9 / 4) % 4, s = sin(b / 2), h = abs(sin(b / 2)); return [
    { F: [.5, -.5 + s * .4], B: [.5, -.5 - s * .4], fh: 'open', bh: 'open', hx: s * 34, hy: 12 + h * 16, lean: -s * .1, tilt: s * .14 },
    { F: [.3, -.85], fh: 'point', B: 'hip', bh: 'fist', hx: s * 40, hy: 14 + h * 14, lean: s * .12, tilt: -s * .1 },
    { F: ['chest', s * .16], B: ['chest', -s * .16], fh: 'fist', bh: 'fist', hx: s * 26, hy: 20 + h * 22, tilt: s * .16, kickF: max(0, s) * 90, kickB: max(0, -s) * 90 },
    { F: [.72, .05 + s * .34], B: [.72, .05 + s * .34], fh: 'flat', bh: 'flat', hx: -s * 30, hy: 10 + h * 18, tilt: -s * .12 }][k]; },
  fly: t => ({ F: [.86, .1 + sin(t * 13) * .5], B: [.86, .1 + sin(t * 13) * .5], fh: 'open', bh: 'open', jump: 70 + sin(t * 13) * 14, legs: 1 }),
};
export const POSE = P;

// places on the body that a hand can go to, as [x, y] from that arm's own shoulder, in arm lengths
function anchor(name, D, J, side) {
  const S = side > 0 ? J.SR : J.SL, H = J.head, R = D.R, n = J.neck, h = J.hip, c = cos(J.tilt), s = sin(J.tilt), hd = (x, y) => [H[0] + (x * side * c - y * s) * R, H[1] + (x * side * s + y * c) * R];
  const at = { chin: () => hd(.2, 1.02), cheek: () => hd(.98, .92), mouth: () => hd(.82, 1.02), eye: () => hd(.92, .5), brow: () => hd(.86, .3), temple: () => hd(1.2, 0), salute: () => hd(1.22, -.1), ear: () => hd(1.12, .66), top: () => hd(1.12, -.26), sip: () => hd(.74, 1.0), chest: () => [n[0] + side * 26, n[1] + D.tor * .4], belly: () => [h[0] + side * (D.hipW * .5), h[1] - D.tor * .3], hip: () => [h[0] + side * (D.hipW + 12 + (D.belly || 0) * .5), h[1] - 18], palms: () => [n[0] + side * 12, n[1] + D.tor * .3], clap: () => [n[0] + side * 10, n[1] + D.tor * .32], crossF: () => [n[0] - side * D.shW * .55, n[1] + D.tor * .46], crossB: () => [n[0] - side * D.shW * .5, n[1] + D.tor * .56] }[name]();
  return [(at[0] - S[0]) / D.arm, (at[1] - S[1]) / D.arm];
}
// which way the hand points there, for the right arm (0 is right, up is minus a quarter turn). The left arm is mirrored.
const UP = -PI / 2, ABS = { palms: [UP - .16], clap: [UP - .12], hip: [PI / 2 + .7], chin: [UP - .5], cheek: [UP - .3], mouth: [UP - .95], sip: [UP - .5], eye: [UP - .7], brow: [UP - 1.05], temple: [UP - .35], salute: [UP - .8], ear: [UP - .12], top: [UP - .75], chest: [PI + .35], belly: [PI - .2], crossF: [PI + .2], crossB: [PI + .2] };
// Turns a named pose into plain numbers for the left and right side
function solve(L, name, t, dir) {
  const q = (P[name] || P.rest)(t), o = { ...REST, dir }, D = dims(L); o.lean = (q.lean || 0) * dir; o.bend = (q.bend || 0) * dir; o.tilt = (q.tilt || 0) * dir; o.pitch = q.pitch || 0; o.hx = (q.hx || 0) * dir; o.hy = (q.hy || 0) * D.leg / 292; o.shL = o.shR = (q.up || 0) * D.arm / 262; o.y = -(q.jump || 0);
  const J = joints(L, o); for (const [k, h, a, e, side] of [['F', 'fh', 'fa', 'fe', dir], ['B', 'bh', 'ba', 'be', -dir]]) {
    let v = q[k]; const named = typeof v === 'string' ? v : Array.isArray(v) && typeof v[0] === 'string' ? v[0] : ''; let x, y; if (named) { [x, y] = anchor(named, D, J, side); if (Array.isArray(v)) { x += named === 'clap' ? v[1] * side : 0; y += named === 'clap' ? 0 : v[1]; } } else { x = v[0] * side; y = v[1]; }
    const u = side > 0 ? 'r' : 'l'; o[u + 'x'] = x; o[u + 'y'] = y; o[u + 'h'] = q[h] || 'relax'; const el = q[e]; if (el != null) o[u + 'e'] = el;
    const ha = q[a] || 0; o[u + 'a'] = (a === 'fa' ? dir : -dir) * (a === 'fa' ? 1 : -1) * ha; const ab = ABS[named]; if (ab) o['abs' + u] = side > 0 ? ab[0] : PI - ab[0]; if (ab && ha) { o['abs' + u] += ha * dir; o[u + 'a'] = 0; }
    if (['chin', 'cheek', 'mouth', 'sip', 'eye', 'brow', 'temple', 'salute', 'ear', 'top'].includes(named)) o['z' + u.toUpperCase()] = 1;
  }
  if (q.kickF) o[(dir > 0 ? 'fr' : 'fl') + 'y'] = -q.kickF; if (q.kickB) o[(dir > 0 ? 'fl' : 'fr') + 'y'] = -q.kickB; if (q.legs) { o.fly = -20 + sin(t * 9) * 10; o.fry = -30 - sin(t * 9) * 10; }
  return o;
}
const NUM = ['y', 'hx', 'hy', 'lean', 'bend', 'tilt', 'pitch', 'shL', 'shR', 'flx', 'fly', 'frx', 'fry', 'fla', 'fra'], ARM = ['lx', 'ly', 'rx', 'ry', 'la', 'ra'];
const HANDS = ['lh', 'rh', 'zL', 'zR', 'bL', 'bR', 'le', 're', 'absl', 'absr'];

// ---------- walking and running: feet stay planted while the body moves over them
export function gait(o, L, ph, dir, run) {
  const D = dims(L), S = D.leg * (run ? .5 : .32), H = D.leg * (run ? .34 : .17), st = run ? .42 : .56;
  const f = p => { p = ((p % 1) + 1) % 1; if (p < st) return [S * (1 - 2 * p / st), 0, p < .1 ? -.4 * (1 - p / .1) : p > st - .14 ? .6 * (p - st + .14) / .14 : 0]; const q = (p - st) / (1 - st); return [-S * cos(PI * q), -sin(PI * q) * H, lerp(.6, -.4, q)]; };
  const a = f(ph), b = f(ph + .5), w = sin(ph * PI * 2); o.flx = a[0] * dir + 14; o.fly = a[1]; o.fla = a[2]; o.frx = b[0] * dir - 14; o.fry = b[1]; o.fra = b[2]; o.step = 1;
  o.hy = (run ? 10 : 3) + abs(cos(ph * PI * 2)) * (run ? 20 : 9); if (run) o.y -= max(0, sin(ph * PI * 4 - 1)) * 22; o.lean = (run ? .24 : .07) * dir; o.yaw = .62 * dir; const k = run ? .62 : .42;
  const arm = s => run ? [s * k * dir + .1 * dir, .42 - abs(s) * .1] : [s * k * dir, .92 - abs(s) * .1]; const A = arm(-cos(ph * PI * 2)), B = arm(cos(ph * PI * 2)); [o.lx, o.ly] = A; [o.rx, o.ry] = B; o.lh = o.rh = run ? 'fist' : 'relax'; o.absl = o.absr = null; o.zL = o.zR = 0; o.le = -dir * .9; o.re = dir * .9; o.la = o.ra = 0; o.bL = dir < 0; o.bR = dir > 0; if (run) { o.pitch = -.06; } o.tilt = w * .02; return o;
}
export const stride = (L, run) => { const D = dims(L); return D.leg * D.s * (run ? .5 * 2 / .42 : .32 * 2 / .56); };

// ---------- one actor at one moment
// A: { L, seed, keys: [{ t, pose, mood, dir, d }], moves: [{ a, b, x0, x1, run, kind }], talk: [{ a, b, open(t), wide(t), loud(t) }], look(t) }
const last = (a, t, k = 't') => { let i = -1; while (i + 1 < a.length && a[i + 1][k] <= t) i++; return i; };
export function where(A, t) { let x = A.x0, m = null; for (const q of A.moves) { if (t >= q.b) x = q.x1; else if (t >= q.a) { x = lerp(q.x0, q.x1, q.ease ? smooth((t - q.a) / (q.b - q.a)) : (t - q.a) / (q.b - q.a)); m = q; } } return { x, m }; }
function faceOf(mood, talking) { const f = { ...(MOODS[mood] || MOODS.normal).f }; if (f.gape && !talking) f.open = f.gape; if (talking) f.grit = 0; delete f.gape; return f; }
export function actAt(A, t, lite) {
  const L = A.L, s = A.seed, i = Math.max(0, last(A.keys, t)), K = A.keys[i], Q = A.keys[i - 1], T = t + s * 3, M = MOODS[K.mood] || MOODS.normal;
  let o = solve(L, K.pose, T, K.dir); const talk = A.talk.find(q => t >= q.a - .02 && t <= q.b + .05); let yaw = .42 * K.dir, f = faceOf(K.mood, talk); const u = Q ? (t - K.t) / (K.d || .34) : 1;
  if (Q && u < 1.3) { // ease in with a little overshoot: the body leads and the hands arrive after it
    const p = solve(L, Q.pose, T, Q.dir), eb = back(u * 1.1, 1.0), ea = back((u - .1) * 1.05, 1.7); for (const k of NUM) o[k] = lerp(p[k] || 0, o[k] || 0, eb); for (const k of ARM) o[k] = lerp(p[k] || 0, o[k] || 0, ea); if (u < .42) for (const k of HANDS) o[k] = p[k];
    if (Q.dir !== K.dir) { yaw = lerp(.42 * Q.dir, yaw, smooth(u * 1.3)); if (u < .4) o.dir = Q.dir; o.hy += sin(clamp(u) * PI) * 10; }
    const g = faceOf(Q.mood, talk), e = smooth(u * 1.8); for (const k of ['smile', 'browY', 'browA', 'browS', 'lid', 'lid2', 'pitch', 'tilt', 'gx', 'gy', 'blush']) f[k] = lerp(g[k] || 0, f[k] || 0, e); f.pup = lerp(g.pup || 1, f.pup || 1, e); if (e < .5) { f.eye = g.eye; f.grit = g.grit; f.open = g.open; }
  }
  const D = dims(L); o.pitch += f.pitch || 0; o.tilt += (f.tilt || 0) * K.dir; delete f.pitch; delete f.tilt; if (f.gx) f.gx *= K.dir; Object.assign(o, f);
  // never quite still: breathing, weight shifting and small looks around
  const slow = M.slow ? .7 : 1; o.breath = sin(T * 2.1 * slow); o.hx += sin(T * .9 * slow) * 5; o.lean += sin(T * .9 * slow + 1) * .012; o.shL += o.breath * 2.5; o.shR += o.breath * 2.5; o.ly += o.breath * -.006; o.ry += o.breath * -.006; o.tilt += sin(T * .73) * .018;
  if (M.bob && !talk) o.hy += abs(sin(T * 3.6)) * 3 * M.bob; const shv = K.pose === 'laugh' ? 0 : M.shiver || 0; if (shv) { o.hx += sin(t * 61) * 1.6 * shv; o.tilt += sin(t * 53) * .006 * shv; }
  o.yaw = yaw; if (!f.gx) o.gx = clamp((A.look ? A.look(t) : K.dir * .4)) * 0 + K.dir * .35 + (rnd(floor(T * .7) + s) - .5) * .34;
  if (talk) { const n = t - talk.a, l = talk.loud(t), op = talk.open(t); o.open = max(o.open || 0, op); o.wide = talk.wide(t); o.pitch += (l - .45) * .2 - .03; o.tilt += sin(n * 3.1 + s) * .05; o.hy += -l * 4; o.lean += sin(n * 2.3) * .02; o.browY = (o.browY || 0) + (l > .72 ? .35 : 0); const pump = (l - .5) * .09; if (K.pose !== 'phone' && K.pose !== 'drink') { if (K.dir > 0) o.ry -= pump; else o.ly -= pump; } }
  // blinking
  if (!o.eye && !A.still) { const per = 2.6 + rnd(s + 5) * 1.6, k = floor(T / per), at = k * per + rnd(k + s) * (per - .3), b = T - at; if (b > 0 && b < .15) o.lid = max(o.lid || 0, 1 - abs(b / .15 - .5) * 1.2); if (Q && Q.dir !== K.dir && u > .15 && u < .5) o.lid = 1; }
  // moving across the stage
  const { x, m } = where(A, t); o.x = x; if (m && m.kind !== 'slide') { const d = m.x1 > m.x0 ? 1 : -1, ph = abs(x - m.x0) / stride(L, m.run) + .1, keep = { ...o }; o.dir = d; gait(o, L, ph, d, m.run); const into = smooth((m.b - t) / .22); if (into < 1) for (const k of [...NUM, ...ARM]) o[k] = lerp(keep[k] || 0, o[k] || 0, into); if (into < .5) for (const k of HANDS) o[k] = keep[k]; o.yaw = lerp(yaw, o.yaw, into); if (into < .5) o.dir = keep.dir; if (m.kind === 'sneak') { o.hy += 40; o.lean = .2 * d; } }
  // one off actions: jump, spin, faint, fly away, pop up
  for (const c of A.acts || []) { const v = t - c.t; if (v < 0 || v > c.d + (c.stay ? 1e6 : 0)) continue; const w = clamp(v / c.d);
    if (c.k === 'jump') { const q = w < .2 ? 0 : w > .85 ? 0 : (w - .2) / .65; o.y -= sin(q * PI) * 190; o.hy += w < .2 ? sin(w / .2 * PI / 2) * 46 : w > .85 ? sin((1 - w) / .15 * PI) * 40 : 0; if (q > .05 && q < .95) { o.fly = -30; o.fry = -44; o.lx = -.5; o.ly = -.7; o.rx = .5; o.ry = -.7; o.lh = o.rh = 'open'; o.absl = o.absr = null; o.sy = 1.06; o.sx = .96; } }
    if (c.k === 'spin') { const r = w * PI * 4; o.sx = max(.12, abs(cos(r))); o.yaw = cos(r) * .3; o.lx = -.85; o.rx = .85; o.ly = o.ry = -.05; o.lh = o.rh = 'open'; o.absl = o.absr = null; o.y -= sin(w * PI) * 40; }
    if (c.k === 'faint') { const q = w < .5 ? smooth(w / .5) * .16 : lerp(.16, 1, back((w - .5) / .5, .6)); o.rot = -K.dir * q * PI / 2; o.pivot = -20; o.eye = w > .4 ? 'spiral' : o.eye; o.smile = -.4; o.grit = 0; o.lx = -.4; o.ly = -.55 * q + .6 * (1 - q); o.rx = .5; o.ry = -.5 * q + .6 * (1 - q); o.lh = o.rh = 'open'; o.absl = o.absr = null; o.y -= q * 26; if (w >= 1) o.open = max(o.open || 0, .1 + .06 * sin(t * 3)); }
    if (c.k === 'pop') { const q = back(w, 2.4); o.s *= max(.02, q); } if (c.k === 'away') { o.y -= w * w * 2200; o.sy = 1 + w * .3; o.lx = -.2; o.rx = .3; o.ry = -.98; o.ly = .9; o.rh = 'fist'; o.absl = o.absr = null; o.fly = -20; o.fry = -40; }
    if (c.k === 'shake') { o.hx += sin(v * 60) * 9 * (1 - w); } if (c.k === 'hop') { o.y -= sin(w * PI) * 46; o.sy = 1 + sin(w * PI * 2) * -.05; o.sx = 1 - sin(w * PI * 2) * -.04; } if (c.k === 'zap') { o.hx += sin(v * 90) * 12; o.eye = 'x'; }
  }
  if (!lite) { const b = actAt(A, max(0, t - .085), 1); const D2 = (o.x - b.x) + (o.hx - b.hx) + (o.lean - b.lean) * 420 + (o.tilt - b.tilt) * 260; o.hair = clamp(D2 / 60, -1.2, 1.2) + sin(T * 1.7) * .04; }
  return o;
}
