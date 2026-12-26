// The cast: every character is drawn from numbers, so arms, legs, faces and clothes all bend and move.
export const INK = '#1b1230';
const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const shade = (hex, k) => { if (!/^#[0-9a-f]{6}$/i.test(hex || '')) hex = '#8b8796'; const n = parseInt(hex.slice(1), 16), f = v => Math.round(clamp(k < 0 ? v * (1 + k) : v + (255 - v) * k, 0, 255)); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };

// ---------- body sizes. Feet stand on 0,0 and up is negative.
export function dims(L) {
  const k = L.kind;
  if (k === 'brain') return { leg: 104, tor: 14, neck: -30, R: 150, arm: 150, shW: 124, hipW: 44, limb: 31, legW: 34, s: .74 * (L.scale || 1), foot: 42, hand: .88, shY: 30 };
  const o = { leg: 292, tor: 250, neck: 14, R: 134, arm: 262, shW: 84, hipW: 76, limb: 48, legW: 62, s: 1, foot: 52, hand: 1, shY: 28 };
  const z = L.size || 'adult';
  if (z === 'kid') Object.assign(o, { leg: 178, tor: 172, R: 134, arm: 186, shW: 66, hipW: 62, limb: 42, legW: 54, foot: 44, s: .84, hand: .84, shY: 24 });
  if (z === 'tiny') Object.assign(o, { leg: 100, tor: 126, R: 132, arm: 140, shW: 56, hipW: 56, limb: 38, legW: 50, foot: 36, s: .74, hand: .76, shY: 20 });
  if (z === 'elder') Object.assign(o, { leg: 236, tor: 224, arm: 244, shW: 78, s: .93, stoop: .1 });
  if (z === 'tall') Object.assign(o, { leg: 350, tor: 272, arm: 296, s: 1.04 });
  if (L.build === 'round') { o.belly = 58; o.shW += 10; o.hipW += 14; }
  if (L.build === 'slim') { o.shW -= 8; o.hipW -= 10; o.limb -= 6; o.legW -= 8; }
  if (k === 'robot') { o.limb = 34; o.legW = 38; }
  if (L.scale) o.s *= L.scale; return o;
}

// ---------- small geometry helpers
function ik(ax, ay, bx, by, l1, l2, side) { // side runs from -1 to 1, so a joint can pass smoothly through straight
  let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || .01; const m = l1 + l2 - 1;
  if (d > m) { dx *= m / d; dy *= m / d; d = m; bx = ax + dx; by = ay + dy; }
  const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), h = Math.sqrt(1 - c * c) * l1 * side, ux = dx / d, uy = dy / d;
  return [ax + ux * c * l1 - uy * h, ay + uy * c * l1 + ux * h, bx, by];
}
// where an elbow naturally points, from the direction of the hand (x is away from the body, y is down)
const elbow = (x, y) => { let q = Math.atan2(y, x) * 57.3; if (q < -120) q += 360; return clamp((70 - q) / 15, -1, 1); };
// a limb is one smooth curve that passes through the elbow or knee
const curve = (ax, ay, ex, ey, bx, by) => [ax, ay, 2 * ex - (ax + bx) / 2, 2 * ey - (ay + by) / 2, bx, by];
const cut = (c, t) => { const [a, b, p, q, x, y] = c, u = lerp(a, p, t), v = lerp(b, q, t), w = lerp(p, x, t), z = lerp(q, y, t); return [a, b, u, v, lerp(u, w, t), lerp(v, z, t)]; };
function tube(g, c, w, col, cap = 'round') { g.beginPath(); g.moveTo(c[0], c[1]); g.quadraticCurveTo(c[2], c[3], c[4], c[5]); g.lineCap = cap; g.lineWidth = w; g.strokeStyle = col; g.stroke(); }
const ell = (g, x, y, rx, ry, r = 0) => { g.beginPath(); g.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), r, 0, TAU); };
const paint = (g, fill, w = 7, line = INK) => { if (fill) { g.fillStyle = fill; g.fill(); } if (w) { g.lineWidth = w; g.strokeStyle = line; g.lineJoin = g.lineCap = 'round'; g.stroke(); } };
const OL = 7;

// ---------- hands
function handShape(kind) { // strokes: x1 y1 x2 y2 width, with the wrist at 0,0 and the hand pointing to +x
  const palm = [14, 0, 26, 0, 46];
  switch (kind) {
    case 'open': return [palm, [30, -14, 58, -26, 18], [36, 0, 68, 0, 18], [30, 14, 58, 26, 18], [14, -18, 26, -46, 18]];
    case 'point': return [palm, [30, -10, 76, -12, 18], [16, -18, 30, -36, 17]];
    case 'fist': return [[14, 0, 28, 0, 52], [12, -18, 30, -22, 18]];
    case 'thumb': return [[14, 0, 28, 0, 50], [16, -16, 18, -54, 19]];
    case 'flat': return [palm, [30, -8, 64, -8, 21], [30, 8, 62, 8, 21], [12, -18, 34, -36, 17]];
    case 'claw': return [palm, [30, -14, 52, -24, 18], [34, 4, 58, 6, 18], [14, 18, 34, 34, 17]];
    default: return [[12, 0, 32, 3, 44], [16, -14, 36, -24, 17]];
  }
}
function hand(g, x, y, a, flip, kind, k, skin, pass) {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k * flip); g.lineCap = 'round'; g.beginPath();
  for (const [a1, b1, a2, b2, w] of handShape(kind)) { g.beginPath(); g.moveTo(a1, b1); g.lineTo(a2 + .1, b2); g.lineWidth = w + (pass ? 0 : OL * 2 / k); g.strokeStyle = pass ? skin : INK; g.stroke(); }
  if (pass && kind === 'fist') { g.strokeStyle = INK; g.globalAlpha = .5; g.lineWidth = 4; g.beginPath(); g.moveTo(40, -4); g.lineTo(50, -4); g.moveTo(39, 9); g.lineTo(48, 9); g.stroke(); }
  g.restore();
}

// ---------- the pose, filled in with resting values
export const REST = { x: 0, y: 0, s: 1, sx: 1, sy: 1, rot: 0, hx: 0, hy: 0, lean: 0, bend: 0, yaw: 0, pitch: 0, tilt: 0, shL: 0, shR: 0, lx: -.1, ly: .97, rx: .1, ry: .97, le: null, re: null, lh: 'relax', rh: 'relax', la: 0, ra: 0, flx: 0, fly: 0, frx: 0, fry: 0, fla: 0, fra: 0, lid: 0, lid2: 0, browY: 0, browA: 0, browS: 0, gx: 0, gy: 0, pup: 1, eye: '', open: 0, wide: 0, smile: .35, grit: 0, blush: 0, dir: 1, hair: 0, tail: 0 };

// Works out every joint. Hands are given as arm lengths away from their own shoulder (x to the right, y down).
export function joints(L, p) {
  const D = dims(L), st = (D.stoop || 0) * p.dir, hip = [p.hx, -D.leg + p.hy], a = p.lean + st, nx = hip[0] + Math.sin(a) * D.tor, ny = hip[1] - Math.cos(a) * D.tor;
  const c = Math.cos(a * .8), s = Math.sin(a * .8), turn = 1 - Math.abs(p.yaw) * .14, shift = p.yaw * 10;
  const SL = [nx - D.shW * turn * c + shift - s * D.shY, ny + D.shY * c - D.shW * s - p.shL], SR = [nx + D.shW * turn * c + shift - s * D.shY, ny + D.shY * c + D.shW * s - p.shR];
  const ht = a * .6 + p.tilt * .5, up = D.neck + D.R * .98 - Math.min(p.shL + p.shR, 60) * .12, head = [nx + Math.sin(ht) * up + p.yaw * 12, ny - Math.cos(ht) * up + p.pitch * 10];
  const reach = (S, x, y, d) => { let X = S[0] + x * D.arm, Y = S[1] + y * D.arm; if (Y > -16 && !p.rot) { X += d * (Y + 16) * .55; Y = -16; } return [X, Y]; }; // hands never sink into the floor
  const HL = reach(SL, p.lx, p.ly, -1), HR = reach(SR, p.rx, p.ry, 1);
  const eL = ik(SL[0], SL[1], HL[0], HL[1], D.arm * .5, D.arm * .5, -(p.le ?? elbow(-(HL[0] - SL[0]), HL[1] - SL[1]))), eR = ik(SR[0], SR[1], HR[0], HR[1], D.arm * .5, D.arm * .5, p.re ?? elbow(HR[0] - SR[0], HR[1] - SR[1]));
  const sp = D.hipW * .56, fl = [-sp - 10 + p.flx, p.fly], fr = [sp + 10 + p.frx, p.fry], hl = [hip[0] - sp, hip[1]], hr = [hip[0] + sp, hip[1]], kd = (p.dir > 0 ? -1 : 1) * (L.bottom === 'lungi' || L.bottom === 'saree' || L.bottom === 'skirt' ? (p.step ? .45 : .12) : 1);
  const ank = D.foot * .62, l1 = D.leg * .5, l2 = D.leg * .5 - ank + 2, kl = ik(hl[0], hl[1], fl[0], fl[1] - ank, l1, l2, kd), kr = ik(hr[0], hr[1], fr[0], fr[1] - ank, l1, l2, kd);
  return { D, a, hip, neck: [nx, ny], SL, SR, head, tilt: p.tilt + a * .35, eL, eR, kl, kr, hl, hr, fl: [kl[2], kl[3] + ank], fr: [kr[2], kr[3] + ank] };
}

// ---------- the whole character
export function drawActor(g, L, P, T = 0) {
  const p = { ...REST, ...P }, J = joints(L, p), { D } = J, sk = L.skin;
  g.save(); g.translate(p.x, p.y); const S = D.s * p.s; g.scale(S * p.sx, S * p.sy); if (p.rot) { g.translate(0, p.pivot || 0); g.rotate(p.rot); g.translate(0, -(p.pivot || 0)); }
  if (L.kind === 'ghost') { ghost(g, L, p, J, T); g.restore(); return J; }
  const near = p.dir > 0 ? 'L' : 'R', far = near === 'L' ? 'R' : 'L';
  if (L.kind === 'tiger' || L.kind === 'cat' || L.kind === 'monkey') tail(g, L, p, J, T);
  hairBack(g, L, p, J);
  leg(g, L, p, J, far); leg(g, L, p, J, near); lower(g, L, p, J);
  const raised = s => { const h = s === 'L' ? J.eL : J.eR; return h[3] < J.neck[1] + 30 || p['z' + s]; };
  if (L.kind !== 'brain') { for (const s of [far, near]) if (p['b' + s]) arm(g, L, p, J, s); torso(g, L, p, J); }
  for (const s of [far, near]) if (!raised(s) && !p['b' + s]) arm(g, L, p, J, s);
  head(g, L, p, J, T);
  for (const s of [far, near]) if (raised(s) && !p['b' + s]) arm(g, L, p, J, s);
  g.restore(); return J;
}

function arm(g, L, p, J, s) {
  const D = J.D, S = s === 'L' ? J.SL : J.SR, E = s === 'L' ? J.eL : J.eR, c = curve(S[0], S[1], E[0], E[1], E[2], E[3]), w = D.limb, skin = L.kind === 'robot' ? '#b9c4d6' : L.glove || L.skin;
  const fixed = s === 'L' ? p.absl : p.absr, a = fixed ?? Math.atan2(E[3] - c[3], E[2] - c[2]) + (s === 'L' ? p.la : p.ra), f = s === 'L' ? -1 : 1, kind = s === 'L' ? p.lh : p.rh, fl = (Math.cos(a) * f >= 0 ? 1 : -1) * f * (Math.cos(a) >= 0 ? 1 : -1);
  tube(g, c, w + OL * 2, INK); hand(g, E[2], E[3], a, fl, kind, D.hand, skin, 0);
  tube(g, c, w, L.kind === 'robot' ? '#8d9ab2' : L.kind === 'brain' ? L.skin : L.skin); hand(g, E[2], E[3], a, fl, kind, D.hand, skin, 1);
  if (L.kind === 'robot') { for (let t = .2; t < .95; t += .15) { const q = cut(c, t), n = Math.atan2(q[5] - q[3], q[4] - q[2]) + Math.PI / 2; g.beginPath(); g.moveTo(q[4] - Math.cos(n) * w / 2, q[5] - Math.sin(n) * w / 2); g.lineTo(q[4] + Math.cos(n) * w / 2, q[5] + Math.sin(n) * w / 2); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); } }
  const slv = { tshirt: .46, shirt: .94, suit: .92, kurta: .93, hoodie: .95, saree: .36, frock: .3, polo: .46, pyjama: .93 }[L.top], speed = t => 2 * Math.hypot(lerp(c[2] - c[0], c[4] - c[2], t), lerp(c[3] - c[1], c[5] - c[3], t)) || 1, dim = (d, col = '#2a0f3a') => { g.save(); g.globalAlpha = .13; g.translate(5, 5); tube(g, d, w * .38, col, 'round'); g.restore(); };
  if (slv && L.kind !== 'brain' && L.kind !== 'robot') {
    const col = L.top === 'saree' ? L.blouse || shade(L.topC, -.35) : L.topC, q = cut(c, slv), q2 = cut(c, Math.min(1, slv + OL / speed(slv))), sw = w + (slv < .6 ? 14 : 10), k = s === 'L' ? 1 : -1;
    if (slv < .6) dim(c); if (L.top === 'suit') { const cf = cut(c, Math.min(1, slv + 13 / speed(slv))), cf2 = cut(c, Math.min(1, slv + 19 / speed(slv))); tube(g, cf2, w + 6 + OL * 2, INK, 'butt'); tube(g, cf, w + 6, '#ffffff', 'butt'); }
    // the ink goes round the outside of the shoulder only, so the sleeve joins the shirt cleanly
    tube(g, q2, sw + OL * 2, INK, 'butt'); g.beginPath(); if (s === 'L') g.arc(S[0], S[1], sw / 2 + OL / 2, 1.83, 5.15); else g.arc(S[0], S[1], sw / 2 + OL / 2, -2.0, 1.31); g.lineCap = 'butt'; g.lineWidth = OL; g.strokeStyle = INK; g.stroke(); tube(g, q, sw, col, 'butt'); g.beginPath(); g.arc(S[0], S[1], Math.max(sw / 2, w / 2 + OL + 1), 0, TAU); g.fillStyle = col; g.fill();
    if (E[3] > S[1] + 20 && L.top !== 'suit') { g.save(); g.translate(S[0], S[1]); g.rotate(J.a * .8); g.beginPath(); g.rect(k > 0 ? sw / 2 - 5 : -sw / 2 - OL - 2, -7, OL + 7, 27); g.fillStyle = col; g.fill(); g.restore(); }
    if (L.top === 'hoodie' || L.top === 'shirt') { const m = cut(c, slv - 20 / speed(slv)), n = Math.atan2(m[5] - m[3], m[4] - m[2]) + Math.PI / 2; g.beginPath(); g.moveTo(m[4] - Math.cos(n) * sw / 2, m[5] - Math.sin(n) * sw / 2); g.lineTo(m[4] + Math.cos(n) * sw / 2, m[5] + Math.sin(n) * sw / 2); g.lineCap = 'butt'; g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); }
    dim(cut(c, slv - (slv < .6 ? 16 : 34) / speed(slv)));
  } else dim(cut(c, .94));
  if (L.extras?.includes('bangles') && slv < .6) for (const t of [.86, .91]) { const q = cut(c, t), n = Math.atan2(q[5] - q[3], q[4] - q[2]) + Math.PI / 2; g.beginPath(); g.moveTo(q[4] - Math.cos(n) * w / 2, q[5] - Math.sin(n) * w / 2); g.lineTo(q[4] + Math.cos(n) * w / 2, q[5] + Math.sin(n) * w / 2); g.lineWidth = 8; g.strokeStyle = t < .9 ? '#ffce3a' : '#e8364f'; g.stroke(); }
}

function leg(g, L, p, J, s) {
  const D = J.D, H = s === 'L' ? J.hl : J.hr, K = s === 'L' ? J.kl : J.kr, c = curve(H[0], H[1], K[0], K[1], K[2], K[3]), w = D.legW, b = L.bottom, robot = L.kind === 'robot', bare = b === 'shorts' || b === 'skirt' || b === 'lungi' || b === 'saree' || b === 'frock' || L.kind === 'brain';
  const skin = L.skin, cloth = L.botC || '#2f4b8f', F = s === 'L' ? J.fl : J.fr, fa = s === 'L' ? p.fla : p.fra;
  const bw = bare && L.kind !== 'brain' ? w * .74 : w; tube(g, c, bw + OL * 2, INK); shoe(g, L, F, fa, p, D, s); tube(g, c, bw, robot ? '#8d9ab2' : bare ? skin : cloth);
  if (robot) for (let t = .15; t < .9; t += .16) { const q = cut(c, t); g.beginPath(); g.moveTo(q[4] - w / 2, q[5]); g.lineTo(q[4] + w / 2, q[5]); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); }
  if (b === 'shorts') { tube(g, cut(c, .56), w + 10 + OL * 2, INK, 'butt'); tube(g, cut(c, .535), w + 10, cloth, 'butt'); }
  if (!bare && !robot) { g.save(); g.globalAlpha = .16; g.translate(9, 0); tube(g, c, w * .4, '#160a30'); g.restore(); }
}
function shoe(g, L, F, a, p, D, s) {
  const k = D.foot / 52, d = p.dir * (Math.abs(p.yaw) < .12 && !p.step ? (s === 'L' ? -1 : 1) * p.dir : 1); g.save(); g.translate(F[0], F[1]); g.rotate(a * d); g.scale(k * d, k);
  const sh = L.shoes || 'shoe', c = L.shoeC || '#2a2140';
  if (sh === 'bare') { g.beginPath(); g.moveTo(-26, 0); g.quadraticCurveTo(-30, -34, 0, -34); g.quadraticCurveTo(30, -30, 56, -14); g.quadraticCurveTo(64, 0, 50, 0); g.closePath(); paint(g, L.skin, OL / k); }
  else if (sh === 'sandal') { g.beginPath(); g.moveTo(-26, -4); g.quadraticCurveTo(-30, -36, 0, -36); g.quadraticCurveTo(30, -30, 58, -14); g.lineTo(56, -4); g.closePath(); paint(g, L.skin, OL / k); g.beginPath(); g.roundRect(-34, -9, 98, 13, 6); paint(g, c, OL / k); g.beginPath(); g.moveTo(6, -36); g.lineTo(34, -8); g.moveTo(30, -26); g.lineTo(16, -8); g.lineWidth = 9; g.strokeStyle = c; g.stroke(); }
  else { g.beginPath(); g.moveTo(-32, 0); g.quadraticCurveTo(-38, -46, -6, -46); g.quadraticCurveTo(22, -46, 34, -32); g.quadraticCurveTo(66, -28, 64, 0); g.closePath(); paint(g, c, OL / k); g.beginPath(); g.roundRect(-36, -9, 104, 13, 6); paint(g, sh === 'sneaker' ? '#ffffff' : shade(c.length === 7 ? c : '#2a2140', -.4), OL / k); if (sh === 'sneaker') { g.beginPath(); g.moveTo(8, -40); g.lineTo(18, -26); g.moveTo(20, -36); g.lineTo(30, -23); g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke(); } }
  g.restore();
}

// skirts, sarees and lungis hang from the waist and follow the feet
function lower(g, L, p, J) {
  const b = L.bottom; if (!['skirt', 'lungi', 'saree', 'frock'].includes(b)) return;
  const D = J.D, h = J.hip, w = D.hipW + (D.belly || 0) * .45, top = h[1] - 26, len = b === 'frock' ? .56 : .9, y1 = lerp(h[1], Math.max(J.fl[1], J.fr[1]), len), minx = Math.min(J.fl[0], J.fr[0]), maxx = Math.max(J.fl[0], J.fr[0]), flare = b === 'skirt' || b === 'frock' ? 34 : 6;
  const xl = Math.min(lerp(h[0] - w, minx - 30, len), h[0] - w * .8) - flare, xr = Math.max(lerp(h[0] + w, maxx + 30, len), h[0] + w * .8) + flare, sw = (p.hair || 0) * 16, kl = Math.min(J.kl[0] - 26, h[0] - w * .9), kr = Math.max(J.kr[0] + 26, h[0] + w * .9);
  const path = () => { g.beginPath(); g.moveTo(h[0] - w, top); g.bezierCurveTo(h[0] - w - 10, h[1] + 40, kl, lerp(top, y1, .55), xl - sw, y1 - 6); g.quadraticCurveTo((xl + xr) / 2 - sw, y1 + 22, xr - sw, y1 - 6); g.bezierCurveTo(kr, lerp(top, y1, .55), h[0] + w + 10, h[1] + 40, h[0] + w, top); g.closePath(); };
  const col = L.botC || L.topC; path(); g.fillStyle = col; g.fill(); g.save(); path(); g.clip();
  if (b === 'lungi') { g.lineWidth = 6; g.strokeStyle = shade(col, col === '#ffffff' ? -.12 : .4); g.globalAlpha = .55; g.beginPath(); for (let i = -5; i < 6; i++) { g.moveTo(h[0] + i * 30, top); g.lineTo(h[0] + i * 36 - sw, y1 + 20); } for (let y = top + 30; y < y1; y += 40) { g.moveTo(xl - 20, y); g.lineTo(xr + 20, y); } g.stroke(); g.globalAlpha = 1; }
  else { g.lineWidth = 5; g.strokeStyle = 'rgba(30,8,50,.32)'; g.beginPath(); for (const i of [-.5, -.18, .16, .5]) { g.moveTo(h[0] + i * w, top + 30); g.quadraticCurveTo(h[0] + i * w * 1.2, (top + y1) / 2, lerp(xl, xr, i * .8 + .5) - sw, y1 + 16); } g.stroke(); }
  if (L.trim) { g.lineWidth = b === 'frock' ? 16 : 26; g.strokeStyle = L.trim; g.beginPath(); g.moveTo(xl - sw - 14, y1 - 12); g.quadraticCurveTo((xl + xr) / 2 - sw, y1 + 14, xr - sw + 14, y1 - 12); g.stroke(); }
  g.fillStyle = 'rgba(40,10,60,.15)'; g.beginPath(); g.moveTo(h[0] + w * .45, top); g.quadraticCurveTo(h[0] + w * .3, (top + y1) / 2, xr - 46, y1 + 30); g.lineTo(xr + 60, y1 + 30); g.lineTo(h[0] + w + 60, top); g.fill(); g.restore(); path(); paint(g, null, OL);
}

function torso(g, L, p, J) {
  const D = J.D, n = J.neck, h = J.hip, a = J.a, robot = L.kind === 'robot', hem = { kurta: 118, suit: 40, hoodie: 30, tshirt: 22, polo: 22, shirt: 26, pyjama: 34, frock: 4, saree: 8, vest: 18 }[L.top] || 12;
  const br = (p.breath || 0) * 3, bel = (D.belly || 0) + br, W = D.shW + 12, hw = D.hipW + (L.top === 'kurta' ? 14 : 4);
  g.save(); g.translate(h[0], h[1]); g.rotate(a); const t = D.tor, y = p.yaw * 10, b = p.bend * 60, hx = -p.hx * .0;
  // neck
  if (!robot) { g.save(); g.beginPath(); g.moveTo(-26 + y * .6, -t + 26); g.lineTo(-26 + y * .8, -t - D.neck - 34); g.lineTo(26 + y * .8, -t - D.neck - 34); g.lineTo(26 + y * .6, -t + 26); paint(g, L.kind === 'human' || !L.kind ? shade(L.skin, -.12) : L.skin, OL); g.restore(); }
  const body = () => { g.beginPath(); g.moveTo(-34 + y, -t - 2); g.quadraticCurveTo(-W * .72 + y, -t + 2, -W + y, -t + 34); g.bezierCurveTo(-W - 4 + y + b * .3, -t * .62, -hw - bel * .7 + b, -t * .36, -hw - bel * .25, -8); g.lineTo(-hw - (L.top === 'kurta' ? 16 : 0) + hx, hem); g.quadraticCurveTo(0, hem + 16, hw + (L.top === 'kurta' ? 16 : 0) + hx, hem); g.lineTo(hw + bel * .25, -8); g.bezierCurveTo(hw + bel * .7 + b, -t * .36, W + 4 + y + b * .3, -t * .62, W + y, -t + 34); g.quadraticCurveTo(W * .72 + y, -t + 2, 34 + y, -t - 2); g.quadraticCurveTo(y, -t + 20, -34 + y, -t - 2); g.closePath(); };
  if (robot) { g.beginPath(); g.roundRect(-W - 6 + y * .5, -t - 6, (W + 6) * 2, t + 26, 34); paint(g, L.topC, OL); g.save(); g.clip(); g.fillStyle = 'rgba(20,10,50,.16)'; g.fillRect(W * .35, -t - 10, 200, t + 60); g.restore(); g.beginPath(); g.roundRect(-52 + y, -t * .72, 104, 82, 16); paint(g, '#17203d', 6); const c = ['#ff5a5f', '#ffd23f', '#3ddc97']; c.forEach((k, i) => { ell(g, -28 + i * 28 + y, -t * .72 + 24, 9, 9); paint(g, k, 0); }); g.strokeStyle = '#52e5ff'; g.lineWidth = 5; g.beginPath(); for (let i = 0; i <= 10; i++) g.lineTo(-38 + i * 7.6 + y, -t * .72 + 58 + Math.sin(i * 1.7 + (p.breath || 0) * 3) * 10 * (.4 + p.open)); g.stroke(); g.restore(); return; }
  const col = L.top === 'saree' ? L.blouse || shade(L.topC, -.35) : L.topC; body(); g.fillStyle = col; g.fill(); g.save(); body(); g.clip();
  if (L.pattern === 'stripes') { g.lineWidth = 13; g.strokeStyle = L.patC || '#fff'; g.beginPath(); for (let v = -t + 60; v < hem; v += 40) { g.moveTo(-220, v); g.quadraticCurveTo(0, v + 14, 220, v); } g.stroke(); }
  if (L.pattern === 'dots') { g.fillStyle = L.patC || '#fff'; for (let v = -t + 40, r = 0; v < hem + 20; v += 34, r++) for (let u = -200 + (r % 2) * 20; u < 200; u += 40) { ell(g, u + y, v, 7, 7); g.fill(); } }
  if (L.pattern === 'checks') { g.globalAlpha = .4; g.lineWidth = 9; g.strokeStyle = L.patC || '#fff'; g.beginPath(); for (let u = -180; u < 200; u += 38) { g.moveTo(u + y, -t - 10); g.lineTo(u + y, hem + 20); } for (let v = -t; v < hem + 20; v += 38) { g.moveTo(-220, v); g.lineTo(220, v); } g.stroke(); g.globalAlpha = 1; }
  if (L.pattern === 'floral') for (let v = -t + 40, r = 0; v < hem + 20; v += 50, r++) for (let u = -200 + (r % 2) * 32; u < 200; u += 64) { g.fillStyle = L.patC || '#ffd23f'; for (let i = 0; i < 5; i++) { ell(g, u + y + Math.cos(i * 1.257) * 9, v + Math.sin(i * 1.257) * 9, 6, 6); g.fill(); } g.fillStyle = '#fff'; ell(g, u + y, v, 5, 5); g.fill(); }
  clothes(g, L, p, D, t, y, W, hw, hem, bel);
  // shade: under the chin and down the far side
  g.fillStyle = 'rgba(40,10,60,.16)'; g.beginPath(); g.moveTo(W * .5 + y, -t - 10); g.bezierCurveTo(W * .62 + y, -t * .6, hw * .5 + bel * .6, -t * .3, hw * .45, hem + 30); g.lineTo(300, hem + 30); g.lineTo(300, -t - 10); g.fill(); ell(g, y * 1.5 + p.yaw * 8, -t - 6, 76, 34); g.fill();
  g.restore(); body(); paint(g, null, OL); over(g, L, p, D, t, y, W, hw, hem, bel); g.restore();
}
function clothes(g, L, p, D, t, y, W, hw, hem, bel) {
  const k = L.top, line = (w = 5, c = INK) => { g.lineWidth = w; g.strokeStyle = c; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
  if (k === 'shirt' || k === 'pyjama') { g.beginPath(); g.moveTo(y, -t + 14); g.quadraticCurveTo(y * .6 + bel * .05, -t * .4, 0, hem + 12); line(5); g.fillStyle = k === 'pyjama' ? '#fff' : shade(L.topC, .55); for (let v = -t + 58; v < hem; v += 52) { ell(g, y * .8 + 11, v, 6, 6); g.fill(); } if (k === 'shirt') { g.beginPath(); g.roundRect(26 + y, -t + 74, 44, 50, 6); line(5); } }
  if (k === 'polo') { g.beginPath(); g.moveTo(y, -t + 10); g.lineTo(y, -t + 78); line(5); }
  if (k === 'kurta') { g.beginPath(); g.roundRect(-13 + y, -t, 26, 118, 10); paint(g, L.trim || shade(L.topC, .35), 5); g.fillStyle = '#fff6d8'; for (let i = 0; i < 3; i++) { ell(g, y, -t + 38 + i * 30, 5, 5); g.fill(); } if (L.trim) { g.beginPath(); g.moveTo(-200, hem - 6); g.quadraticCurveTo(0, hem + 12, 200, hem - 6); line(18, L.trim); } }
  if (k === 'suit') { g.beginPath(); g.moveTo(-40 + y, -t - 10); g.lineTo(y, -t * .38); g.lineTo(40 + y, -t - 10); g.closePath(); paint(g, '#ffffff', 5); g.beginPath(); g.moveTo(-13 + y, -t + 20); g.lineTo(13 + y, -t + 20); g.lineTo(9 + y, -t + 42); g.lineTo(19 + y, -t * .5); g.lineTo(y, -t * .4); g.lineTo(-19 + y, -t * .5); g.lineTo(-9 + y, -t + 42); g.closePath(); paint(g, L.trim || '#d92b3a', 5); g.beginPath(); g.moveTo(y, -t * .38); g.lineTo(0, hem + 14); line(5); g.fillStyle = INK; ell(g, 14, -t * .2, 6, 6); g.fill(); ell(g, 14, -t * .02, 6, 6); g.fill(); }
  if (k === 'hoodie') { g.beginPath(); g.roundRect(-58, -t * .34, 116, 74, 24); line(5); g.beginPath(); g.moveTo(-200, hem - 12); g.quadraticCurveTo(0, hem + 6, 200, hem - 12); line(5); }
  if (k === 'vest') { g.fillStyle = L.skin; g.beginPath(); g.moveTo(-200, -t - 20); g.lineTo(-52 + y, -t - 20); g.quadraticCurveTo(-46 + y, -t + 60, -W + 10 + y, -t + 92); g.lineTo(-200, -t + 92); g.closePath(); g.fill(); line(5); g.beginPath(); g.moveTo(200, -t - 20); g.lineTo(52 + y, -t - 20); g.quadraticCurveTo(46 + y, -t + 60, W - 10 + y, -t + 92); g.lineTo(200, -t + 92); g.closePath(); g.fill(); line(5); g.beginPath(); g.moveTo(-46 + y, -t - 10); g.quadraticCurveTo(y, -t + 74, 46 + y, -t - 10); g.closePath(); g.fill(); line(5); }
  if (k === 'frock' && L.trim) { g.beginPath(); g.moveTo(-200, -20); g.quadraticCurveTo(0, -8, 200, -20); line(22, L.trim); }
}
function over(g, L, p, D, t, y, W, hw, hem, bel) { // things that sit on top of the outline
  const k = L.top; g.lineJoin = 'round';
  if (k === 'shirt' || k === 'polo' || k === 'pyjama') { const c = k === 'polo' ? L.trim || shade(L.topC, -.25) : shade(L.topC, .22); for (const d of [-1, 1]) { g.beginPath(); g.moveTo(y, -t + 26); g.lineTo(d * 40 + y, -t - 14); g.lineTo(d * 56 + y, -t + 14); g.lineTo(d * 24 + y, -t + 44); g.closePath(); paint(g, c, 6); } }
  if (k === 'suit') for (const d of [-1, 1]) { g.beginPath(); g.moveTo(d * 38 + y, -t - 12); g.lineTo(d * 62 + y, -t + 28); g.lineTo(d * 44 + y, -t + 50); g.lineTo(d * 56 + y, -t + 62); g.lineTo(y + d * 3, -t * .38); g.lineTo(d * 26 + y, -t + 24); g.closePath(); paint(g, shade(L.topC, .16), 6); }
  if (k === 'hoodie') { g.beginPath(); g.moveTo(-60 + y, -t + 18); g.quadraticCurveTo(-58 + y, -t - 34, y, -t - 26); g.quadraticCurveTo(58 + y, -t - 34, 60 + y, -t + 18); g.quadraticCurveTo(y, -t + 58, -60 + y, -t + 18); paint(g, shade(L.topC, -.18), 6); g.lineWidth = 6; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(-18 + y, -t + 34); g.lineTo(-20 + y, -t + 84); g.moveTo(18 + y, -t + 34); g.lineTo(20 + y, -t + 78); g.stroke(); }
  if (k === 'saree') { // the pallu goes over one shoulder
    const d = -1, sway = (p.hair || 0) * 10; const pl = () => { g.beginPath(); g.moveTo(d * 58 + y, -t + 2); g.quadraticCurveTo(d * 96 + y, -t + 4, d * (W + 4) + y, -t + 38); g.bezierCurveTo(d * W * .5, -t * .55, -d * hw * .4, -t * .3, -d * (hw + bel * .3), -22); g.lineTo(-d * (hw + 8), hem + 4); g.lineTo(d * (hw + 6), hem + 4); g.lineTo(d * (hw + bel * .4), -40); g.bezierCurveTo(d * (hw * .6), -t * .3, d * 10, -t * .7, d * 20 + y, -t + 4); g.closePath(); };
    pl(); paint(g, L.topC, OL); g.save(); pl(); g.clip(); g.lineWidth = 16; g.strokeStyle = L.trim || '#ffd23f'; g.beginPath(); g.moveTo(d * 24 + y, -t - 6); g.bezierCurveTo(d * 16, -t * .66, d * hw * .5, -t * .28, d * (hw + bel * .4), -44); g.stroke(); g.lineWidth = 4; g.strokeStyle = 'rgba(30,8,50,.35)'; g.beginPath(); for (const i of [.25, .5, .75]) { g.moveTo(d * lerp(40, W, i) + y, -t + 10); g.quadraticCurveTo(0, -t * .4, -d * hw * (1 - i * .8), hem); } g.stroke(); g.restore(); pl(); paint(g, null, OL);
    g.beginPath(); g.moveTo(d * 50 + y, -t + 2); g.quadraticCurveTo(d * 120 + y - sway, -t + 60, d * (W + 22) - sway * 2, -t * .1); g.lineTo(d * (W - 14) - sway, -t * .1 + 14); g.quadraticCurveTo(d * 92 + y, -t * .6, d * (W - 2) + y, -t + 34); g.closePath(); paint(g, L.topC, OL); }
  if (L.extras?.includes('tie')) { g.beginPath(); g.moveTo(-14 + y, -t + 22); g.lineTo(14 + y, -t + 22); g.lineTo(9 + y, -t + 42); g.lineTo(20 + y, -t * .3); g.lineTo(y, -t * .16); g.lineTo(-20 + y, -t * .3); g.lineTo(-9 + y, -t + 42); g.closePath(); paint(g, L.trim || '#d92b3a', 6); }
  if (L.extras?.includes('towel')) { g.beginPath(); g.moveTo(-W + 6 + y, -t + 30); g.quadraticCurveTo(-70 + y, -t - 14, -38 + y, -t + 2); g.lineTo(-30, -t * .34); g.lineTo(-W + 16, -t * .3); g.closePath(); paint(g, '#fffaf0', 6); g.lineWidth = 8; g.strokeStyle = '#e8364f'; g.beginPath(); g.moveTo(-W + 20, -t * .38); g.lineTo(-32, -t * .42); g.stroke(); }
  if (L.extras?.includes('chain')) { g.beginPath(); g.moveTo(-36 + y, -t + 6); g.quadraticCurveTo(y, -t + 90, 36 + y, -t + 6); g.lineWidth = 8; g.strokeStyle = INK; g.stroke(); g.lineWidth = 4; g.strokeStyle = '#ffce3a'; g.stroke(); ell(g, y, -t + 52, 10, 10); paint(g, '#ffce3a', 4); }
}

// ---------- heads and faces
function headPath(g, L, R, yw) {
  const f = L.face || 'round', w = R * ({ round: .98, long: .88, square: 1, egg: .92, wide: 1.06 }[f] || .96), t = R * ({ long: 1.16, wide: .98 }[f] || 1.06), b = R * ({ long: 1.14, egg: 1.1, square: 1, wide: .94 }[f] || 1.0), j = { square: .84, wide: .84, egg: .5, long: .62 }[f] || .72, c = yw * R * .1;
  g.beginPath(); g.moveTo(0, -t); g.bezierCurveTo(w * .66, -t, w, -t * .56, w, -R * .04); g.bezierCurveTo(w, b * .56, w * j + c, b, c, b); g.bezierCurveTo(-w * j + c, b, -w, b * .56, -w, -R * .04); g.bezierCurveTo(-w, -t * .56, -w * .66, -t, 0, -t); g.closePath();
}
function head(g, L, p, J, T) {
  const D = J.D, R = D.R, [hx, hy] = J.head, yw = p.yaw; g.save(); g.translate(hx, hy); g.rotate(J.tilt); const q = 1 + p.open * .045; g.scale(1 / Math.sqrt(q), q);
  const fn = { brain: brainHead, robot: robotHead, tiger: beast, cat: beast, dog: beast, elephant: beast, monkey: beast, crow: beast }[L.kind] || humanHead; fn(g, L, p, R, yw, T); g.restore();
}
function humanHead(g, L, p, R, yw, T) {
  const sk = L.skin, dk = shade(sk, -.2), w = R * ({ long: .88, wide: 1.06, square: 1, egg: .92 }[L.face] || .98);
  for (const d of [-1, 1]) { const hide = d * yw; if (hide > .55) continue; const ex = d * w * (1 - Math.max(0, hide) * .22) - yw * R * .06, s = 1 - Math.max(0, hide) * .5; ell(g, ex, R * .08, R * .15 * s, R * .2, d * .15); paint(g, sk, OL); ell(g, ex + d * 1, R * .09, R * .07 * s, R * .11, d * .15); paint(g, dk, 0); if (L.extras?.includes('earrings')) { ell(g, ex, R * .33, 9, 11); paint(g, '#ffce3a', 5); } }
  headPath(g, L, R, yw); g.fillStyle = sk; g.fill(); g.save(); headPath(g, L, R, yw); g.clip(); g.fillStyle = 'rgba(70,14,60,.13)'; g.beginPath(); g.ellipse(-R * .24 + yw * R * .1, -R * .12, R * 1.14, R * 1.22, 0, 0, TAU); g.rect(R * 2, -R * 2, -R * 4, R * 4); g.fill('evenodd');
  if (p.blush || L.extras?.includes('blush')) { g.fillStyle = 'rgba(255,80,110,.34)'; for (const d of [-1, 1]) { ell(g, yw * R * .4 + d * R * .56, R * .3, R * .17, R * .11); g.fill(); } }
  g.restore(); headPath(g, L, R, yw); paint(g, null, OL);
  if (L.beard) beard(g, L, p, R, yw);
  face(g, L, p, R, yw, T, sk, dk); hairFront(g, L, p, R, yw); hat(g, L, p, R, yw); brows(g, L, p, R, yw);
}
const eyeAt = (p, R, yw, d) => { const f = d * yw, x = yw * R * .4 + d * R * .37 * (1 - Math.max(0, f) * .24 - Math.max(0, -f) * .04), k = 1 - Math.max(0, f) * .2; return [x, -R * .06 + p.pitch * R * .2, k]; };
function face(g, L, p, R, yw, T, sk, dk) {
  for (const d of [-1, 1]) { const [x, y, k] = eyeAt(p, R, yw, d); eye(g, x, y, R * .2 * k, R * .25, d, p, sk, R, T); if (L.extras?.includes('lashes') && !p.eye) { g.lineWidth = 6; g.strokeStyle = INK; g.lineCap = 'round'; g.beginPath(); const o = -R * .25 * (1 - p.lid * .9); g.moveTo(x + d * R * .17 * k, y + o * .55); g.lineTo(x + d * R * .27 * k, y + o * .55 - 8); g.moveTo(x + d * R * .13 * k, y + o * .8); g.lineTo(x + d * R * .21 * k, y + o * .8 - 12); g.stroke(); } }
  // nose
  const nx = yw * R * .56, ny = R * .2 + p.pitch * R * .22, n = L.nose || 1; g.beginPath(); g.moveTo(nx - R * .1 * n, ny - 2); g.quadraticCurveTo(nx - R * .13 * n, ny + R * .13 * n, nx, ny + R * .12 * n); g.quadraticCurveTo(nx + R * .13 * n, ny + R * .13 * n, nx + R * .1 * n, ny - 2); g.fillStyle = dk; g.globalAlpha = .55; g.fill(); g.globalAlpha = 1; g.lineWidth = 5.5; g.strokeStyle = INK; g.lineCap = 'round'; g.stroke();
  mouth(g, yw * R * .5, R * .5 + p.pitch * R * .16, R, p);
  if (L.stache) stache(g, L, p, R, yw);
  if (L.extras?.includes('pottu')) { ell(g, yw * R * .5, -R * .42 + p.pitch * R * .2, 9, 9); paint(g, '#d8172f', 0); }
  if (L.extras?.includes('specs') || L.extras?.includes('shades')) specs(g, L, p, R, yw);
}
function eye(g, x, y, rx, ry, d, p, sk, R, T) {
  const ln = (w = 8) => { g.lineWidth = w; g.strokeStyle = INK; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
  if (p.eye === 'happy') { g.beginPath(); g.moveTo(x - rx, y + ry * .3); g.quadraticCurveTo(x, y - ry * .95, x + rx, y + ry * .3); return ln(9); }
  if (p.eye === 'x') { g.beginPath(); g.moveTo(x - rx * .8, y - ry * .6); g.lineTo(x + rx * .8, y + ry * .6); g.moveTo(x + rx * .8, y - ry * .6); g.lineTo(x - rx * .8, y + ry * .6); return ln(10); }
  if (p.eye === 'squeeze') { g.beginPath(); g.moveTo(x - d * rx * -.9, y - ry * .5); g.lineTo(x - d * rx * .7, y); g.lineTo(x - d * rx * -.9, y + ry * .5); return ln(9); }
  if (p.eye === 'heart') { const k = rx * 1.25 * (1 + .1 * Math.sin(T * 9)); heart(g, x, y, k); paint(g, '#ff2d55', 6); ell(g, x - k * .4, y - k * .35, k * .16, k * .2, -.6); paint(g, '#fff', 0); return; }
  if (p.eye === 'star') { star(g, x, y, rx * 1.4, rx * .62, 5, T * 1.5); return paint(g, '#ffd23f', 6); }
  ell(g, x, y, rx, ry); g.fillStyle = '#fff'; g.fill();
  if (p.eye === 'spiral') { g.beginPath(); for (let i = 0; i < 40; i++) { const a = i * .42 + T * 7, r = i / 40 * rx * .95; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 1.2); } ln(5); ell(g, x, y, rx, ry); return ln(6); }
  const l = clamp(p.lid), l2 = clamp(p.lid2);
  if (l > .9) { ell(g, x, y, rx + 1, ry + 1); g.fillStyle = sk; g.fill(); g.beginPath(); g.moveTo(x - rx, y + ry * .1); g.quadraticCurveTo(x, y + ry * .62, x + rx, y + ry * .1); return ln(8); }
  g.save(); ell(g, x, y, rx, ry); g.clip(); const pr = R * .098 * p.pup, px = x + clamp(p.gx + p.yaw * .25, -1, 1) * rx * .5, py = y + clamp(p.gy, -1, 1) * ry * .48; ell(g, px, py, pr, pr * 1.12); g.fillStyle = INK; g.fill(); ell(g, px - pr * .34, py - pr * .4, pr * .32, pr * .34); g.fillStyle = '#fff'; g.fill();
  if (l > .02 || p.browA > .25 || p.browA < -.25) { const a = clamp(p.browA, -1, 1) * d * -.3, yy = y - ry + 2 * ry * Math.max(l, Math.abs(p.browA) * .16); g.beginPath(); g.moveTo(x - rx * 1.4, y - ry * 1.5); g.lineTo(x + rx * 1.4, y - ry * 1.5); g.lineTo(x + rx * 1.4, yy + a * rx * 1.4); g.quadraticCurveTo(x, yy + 4, x - rx * 1.4, yy - a * rx * 1.4); g.closePath(); g.fillStyle = shade6(sk, -.1); g.fill(); ln(7); }
  if (l2 > .02) { const yy = y + ry - 2 * ry * l2; g.beginPath(); g.moveTo(x - rx * 1.4, y + ry * 1.5); g.lineTo(x + rx * 1.4, y + ry * 1.5); g.lineTo(x + rx * 1.4, yy + 5); g.quadraticCurveTo(x, yy - 6, x - rx * 1.4, yy + 5); g.closePath(); g.fillStyle = sk; g.fill(); ln(6); }
  g.restore(); ell(g, x, y, rx, ry); ln(6);
}
const shade6 = (c, k) => c[0] === '#' ? shade(c, k) : c;
function mouth(g, x, y, R, p) {
  const o = clamp(p.open), sm = p.smile, w = R * (.24 + .09 * p.wide + .05 * Math.abs(sm) - (p.wide < 0 ? o * .03 : 0)), c = sm * R * .13; g.lineCap = g.lineJoin = 'round';
  if (o < .05 && !p.grit) { g.beginPath(); g.moveTo(x - w, y - c); g.quadraticCurveTo(x, y + c * 1.25, x + w, y - c); g.lineWidth = 7.5; g.strokeStyle = INK; g.stroke(); if (Math.abs(sm) > .5) { g.lineWidth = 5.5; g.beginPath(); for (const d of [-1, 1]) { g.moveTo(x + d * (w - 7), y - c - 7 * Math.sign(sm)); g.quadraticCurveTo(x + d * (w + 5), y - c - 5 * Math.sign(sm), x + d * (w + 5), y - c + 5 * Math.sign(sm)); } g.stroke(); } return; }
  const h = Math.max(R * .5 * o, p.grit * R * .2), m = () => { g.beginPath(); g.moveTo(x - w, y - c); g.quadraticCurveTo(x, y - c * .1 - h * .16 - (sm < 0 ? -c * .8 : 0), x + w, y - c); g.bezierCurveTo(x + w * (.98 - p.wide * .06), y - c + h * .8 + Math.max(0, c), x + w * .55, y + h + c * .5, x, y + h + c * .5); g.bezierCurveTo(x - w * .55, y + h + c * .5, x - w * (.98 - p.wide * .06), y - c + h * .8 + Math.max(0, c), x - w, y - c); g.closePath(); };
  m(); g.fillStyle = '#5a0f2a'; g.fill(); g.save(); m(); g.clip(); ell(g, x + p.yaw * 6, y + h * 1.02 + c * .5, w * .62, h * .42); g.fillStyle = '#ee5670'; g.fill(); g.fillStyle = '#fff'; g.fillRect(x - w * 1.1, y - Math.abs(c) - h * .3 - 12, w * 2.2, Math.abs(c) + h * .3 + 12 + Math.min(16, h * .24)); if (p.grit) { g.fillRect(x - w * 1.2, y - h - 20, w * 2.4, h * 3 + 40); g.lineWidth = 4; g.strokeStyle = INK; g.beginPath(); g.moveTo(x - w * 1.2, y + h * .4); g.lineTo(x + w * 1.2, y + h * .4); for (let i = -2; i <= 2; i++) { g.moveTo(x + i * w * .42, y - h - 10); g.lineTo(x + i * w * .42, y + h * 2); } g.stroke(); } g.restore(); m(); g.lineWidth = 7; g.strokeStyle = INK; g.stroke();
}
function brows(g, L, p, R, yw) {
  const col = L.browC || (L.kind && L.kind !== 'human' ? INK : L.hairC ? shade6(L.hairC, -.15) : INK), w = L.browW || 13; g.lineCap = 'round'; for (const d of [-1, 1]) { const [x, y, k] = eyeAt(p, R, yw, d), rx = R * .22 * k, up = -R * .36 - p.browY * R * .16 - (d * p.browS > 0 ? Math.abs(p.browS) * R * .14 : 0), a = p.browA * R * .13; g.beginPath(); g.moveTo(x - d * rx, y + up + a); g.quadraticCurveTo(x, y + up - R * .06 - (p.browA < 0 ? 0 : -a * .2), x + d * rx, y + up - a * .7 + 4); g.lineWidth = w + 5; g.strokeStyle = INK; g.stroke(); g.lineWidth = w - 3; g.strokeStyle = col; g.stroke(); }
}
function specs(g, L, p, R, yw) {
  const dark = L.extras.includes('shades'), a = eyeAt(p, R, yw, -1), b = eyeAt(p, R, yw, 1), r = R * .3; g.lineWidth = 8; g.strokeStyle = L.specC || INK;
  for (const e of [a, b]) { g.beginPath(); if (dark) g.roundRect(e[0] - r * e[2], e[1] - r * .75, r * 2 * e[2], r * 1.6, r * .5); else g.ellipse(e[0], e[1] + 2, r * e[2], r * 1.02, 0, 0, TAU); if (dark) { g.fillStyle = '#15121f'; g.fill(); } else { g.fillStyle = 'rgba(190,230,255,.22)'; g.fill(); } g.stroke(); if (dark) { g.save(); g.clip(); g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(e[0] - 26, e[1] - 40); g.lineTo(e[0] - 6, e[1] - 40); g.lineTo(e[0] - 30, e[1] + 40); g.lineTo(e[0] - 50, e[1] + 40); g.fill(); g.restore(); } }
  g.beginPath(); g.moveTo(a[0] + r * a[2], a[1] - 4); g.quadraticCurveTo((a[0] + b[0]) / 2, a[1] - 16, b[0] - r * b[2], b[1] - 4); if (yw > -.6) { g.moveTo(a[0] - r * a[2], a[1] - 4); g.lineTo(-R * .97, a[1] + 4); } if (yw < .6) { g.moveTo(b[0] + r * b[2], b[1] - 4); g.lineTo(R * .97, b[1] + 4); } g.stroke();
}
function stache(g, L, p, R, yw) {
  const x = yw * R * .52, y = R * .36 + p.pitch * R * .18 - p.open * 4, c = L.stacheC || L.hairC || INK, k = L.stache === 'big' ? 1.25 : 1; g.beginPath(); g.moveTo(x, y - 4);
  if (L.stache === 'thin') { g.quadraticCurveTo(x + R * .2, y - 12, x + R * .33, y + 14); g.quadraticCurveTo(x + R * .16, y + 6, x, y + 8); g.quadraticCurveTo(x - R * .16, y + 6, x - R * .33, y + 14); g.quadraticCurveTo(x - R * .2, y - 12, x, y - 4); }
  else { g.bezierCurveTo(x + R * .12 * k, y - R * .13 * k, x + R * .36 * k, y - R * .04, x + R * .44 * k, y + R * .1 - (L.stache === 'big' ? R * .12 : 0)); g.bezierCurveTo(x + R * .3 * k, y + R * .2, x + R * .1, y + R * .16, x, y + R * .07); g.bezierCurveTo(x - R * .1, y + R * .16, x - R * .3 * k, y + R * .2, x - R * .44 * k, y + R * .1 - (L.stache === 'big' ? R * .12 : 0)); g.bezierCurveTo(x - R * .36 * k, y - R * .04, x - R * .12 * k, y - R * .13 * k, x, y - 4); }
  g.closePath(); paint(g, c, 5.5);
}
function beard(g, L, p, R, yw) {
  const c = L.hairC || INK, d = p.open * 14; g.save(); g.beginPath(); g.moveTo(-R * .97, R * .02); g.bezierCurveTo(-R * .95, R * .5, -R * .8, R * 1.12 + d, yw * R * .12, R * (L.beard === 'long' ? 1.42 : 1.12) + d); g.bezierCurveTo(R * .8, R * 1.12 + d, R * .95, R * .5, R * .97, R * .02); g.quadraticCurveTo(R * .84, R * .34, R * .5 + yw * R * .2, R * .3); g.quadraticCurveTo(yw * R * .46, R * .2, -R * .5 + yw * R * .2, R * .3); g.quadraticCurveTo(-R * .84, R * .34, -R * .97, R * .02); g.closePath(); paint(g, c, OL); g.restore();
}

// ---------- hair, back then front
function hairBack(g, L, p, J) {
  const R = J.D.R, [hx, hy] = J.head, h = L.hair, c = L.hairC || '#1f1626', yw = p.yaw, sw = p.hair || 0; if (!L.hair || (L.kind && L.kind !== 'human')) return; g.save(); g.translate(hx, hy); g.rotate(J.tilt);
  const X = -yw * R * .16;
  if (h === 'long') { g.beginPath(); g.moveTo(X - R * 1.02, -R * .2); g.bezierCurveTo(X - R * 1.24, R * .5, X - R * 1.14 - sw * 30, R * 1.2, X - R * .9 - sw * 46, R * 1.62); g.quadraticCurveTo(X - sw * 40, R * 1.76, X + R * .9 - sw * 46, R * 1.62); g.bezierCurveTo(X + R * 1.14 - sw * 30, R * 1.2, X + R * 1.24, R * .5, X + R * 1.02, -R * .2); g.closePath(); paint(g, c, OL); }
  if (h === 'bob') { g.beginPath(); g.moveTo(X - R * 1.02, -R * .3); g.bezierCurveTo(X - R * 1.3, R * .3, X - R * 1.2 - sw * 14, R * .74, X - R * 1.0 - sw * 20, R * .86); g.quadraticCurveTo(X, R * .98, X + R * 1.0 - sw * 20, R * .86); g.bezierCurveTo(X + R * 1.2 - sw * 14, R * .74, X + R * 1.3, R * .3, X + R * 1.02, -R * .3); g.closePath(); paint(g, c, OL); }
  if (h === 'braid') { const s = p.dir > 0 ? -1 : 1, x0 = X + s * R * .62; for (let i = 6; i >= 0; i--) { const t = i / 6, x = x0 + s * R * (.3 + .1 * Math.sin(t * 3)) - sw * 60 * t * t, y = R * (.44 + t * 1.75), r = R * (.25 - t * .09); ell(g, x, y, r, r * .92, s * .3); paint(g, c, OL); } const ex = x0 + s * R * .32 - sw * 66; ell(g, ex, R * 2.34, 15, 22); paint(g, '#e8364f', 6); }
  if (h === 'pony') { const s = p.dir > 0 ? -1 : 1, x0 = X + s * R * .5; g.beginPath(); g.moveTo(x0, -R * .86); g.bezierCurveTo(x0 + s * R * 1.1, -R * 1.2, x0 + s * R * 1.2 - sw * 60, R * .1, x0 + s * R * .74 - sw * 90, R * .66); g.bezierCurveTo(x0 + s * R * .72 - sw * 40, R * .1, x0 + s * R * .5, -R * .3, x0 + s * R * .1, -R * .5); g.closePath(); paint(g, c, OL); }
  if (h === 'pigtails') for (const d of [-1, 1]) { const x0 = X + d * R * .98; g.beginPath(); g.moveTo(x0 - d * 12, -R * .26); g.bezierCurveTo(x0 + d * R * .8, -R * .7, x0 + d * R * .82 - sw * 50, R * .46, x0 + d * R * .16 - sw * 50, R * .6); g.bezierCurveTo(x0 + d * R * .3 - sw * 20, R * .2, x0 + d * R * .1, 0, x0 - d * 12, R * .04); g.closePath(); paint(g, c, OL); }
  if (h === 'bun' || h === 'topbun') { const s = p.dir > 0 ? -1 : 1, x = h === 'topbun' ? X * .4 : X + s * R * .72, y = h === 'topbun' ? -R * 1.2 : -R * .5; ell(g, x - sw * 5, y, R * .42, R * .4); paint(g, c, OL); if (L.extras?.includes('jasmine')) for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; ell(g, x - sw * 5 + Math.cos(a) * R * .4, y + Math.sin(a) * R * .38, 11, 11); paint(g, '#fffdf2', 4); } }
  if (h === 'afro') { ell(g, X * .5, -R * .34, R * 1.4, R * 1.26); paint(g, c, OL); }
  g.restore();
}
function hairFront(g, L, p, R, yw) {
  const h = L.hair, c = L.hairC || '#1f1626', X = yw * R * .12, hi = shade6(c, .18), top = -R * ({ long: 1.16, wide: .98 }[L.face] || 1.06), w = R * ({ long: .88, wide: 1.06, square: 1, egg: .92 }[L.face] || .98); if (!h || h === 'bald') return;
  const gloss = (x, y, a, b, r) => { g.lineWidth = 9; g.lineCap = 'round'; g.strokeStyle = hi; g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
  if (h === 'sides') { for (const d of [-1, 1]) { if (d * yw > .6) continue; g.beginPath(); g.moveTo(d * w * .98, -R * .44); g.bezierCurveTo(d * R * 1.24, -R * .5, d * R * 1.3, R * .06, d * w * 1.02, R * .06); g.quadraticCurveTo(d * w * .86, -R * .1, d * w * .98, -R * .44); paint(g, c, OL); } return; }
  g.beginPath();
  if (h === 'short' || h === 'slick') { const wd = h === 'slick'; g.moveTo(-w * 1.02, R * .02); g.bezierCurveTo(-w * 1.2, -R * .7, -R * .66, top - R * .3, X, top - R * .24); g.bezierCurveTo(R * .72, top - R * .3, w * 1.2, -R * .7, w * 1.02, R * .02); g.quadraticCurveTo(w * .96, -R * .3, w * .8 + X * .4, -R * .46); if (wd) { g.quadraticCurveTo(R * .5 + X, -R * .7, X, -R * .5); g.quadraticCurveTo(-R * .5 + X, -R * .7, -w * .8 + X * .4, -R * .46); } else { g.quadraticCurveTo(R * .5 + X, -R * .42, R * .28 + X, -R * .7); g.quadraticCurveTo(-R * .1 + X, -R * .38, -w * .8 + X * .4, -R * .46); } g.quadraticCurveTo(-w * .96, -R * .3, -w * 1.02, R * .02); g.closePath(); paint(g, c, OL); gloss(X - R * .1, -R * .3, 3.6, 4.4, R * .82); if (wd) { g.lineWidth = 5; g.strokeStyle = hi; g.beginPath(); for (const i of [-.3, .05, .4]) { g.moveTo(X + i * R, -R * .66); g.quadraticCurveTo(X + i * R * 1.1, -R * .95, X + i * R * .8, top - R * .1); } g.stroke(); } }
  else if (h === 'spiky') { g.moveTo(-w * 1.02, 0); const n = 7; for (let i = 0; i <= n; i++) { const a = Math.PI * (1.06 + i / n * .88), a2 = Math.PI * (1.06 + (i + .5) / n * .88), r = R * 1.42, q = R * 1.04; g.lineTo(Math.cos(a) * q + X, Math.sin(a) * q); if (i < n) g.lineTo(Math.cos(a2) * r + X * 2 + (p.hair || 0) * -14, Math.sin(a2) * r - 6); } g.lineTo(w * 1.02, 0); g.lineTo(w * .8 + X, -R * .34); g.lineTo(R * .46 + X, -R * .6); g.lineTo(R * .2 + X, -R * .34); g.lineTo(-R * .12 + X, -R * .62); g.lineTo(-R * .42 + X, -R * .34); g.lineTo(-w * .8 + X, -R * .42); g.closePath(); paint(g, c, OL); }
  else if (h === 'curly' || h === 'afro') { const pts = []; const n = 9; for (let i = 0; i <= n; i++) { const a = Math.PI * (.97 + i / n * 1.06); pts.push([Math.cos(a) * R * 1.02 + X * .5, Math.sin(a) * R * 1.04 - R * .04]); } g.moveTo(pts[0][0], pts[0][1]); for (let i = 0; i < n; i++) { const [a, b] = pts[i], [q, z] = pts[i + 1], mx = (a + q) / 2, my = (b + z) / 2, l = Math.hypot(mx, my) || 1; g.quadraticCurveTo(mx + mx / l * R * .4, my + my / l * R * .4, q, z); } const f = 6; for (let i = 0; i < f; i++) { const x0 = lerp(w * .96, -w * .96, i / f) + X, x1 = lerp(w * .96, -w * .96, (i + 1) / f) + X; g.quadraticCurveTo((x0 + x1) / 2, i === 0 || i === f - 1 ? -R * .12 : -R * .3, x1, -R * (i === f - 1 ? .02 : .56)); } g.closePath(); paint(g, c, OL); g.lineWidth = 6; g.strokeStyle = hi; g.beginPath(); for (const [a, b] of [[-.5, -.9], [-.1, -1.12], [.36, -.98]]) { g.moveTo(X + a * R - 14, b * R + 10); g.quadraticCurveTo(X + a * R - 6, b * R - 14, X + a * R + 16, b * R); } g.stroke(); }
  else if (h === 'fringe' || h === 'bob' || h === 'pigtails') { g.moveTo(-w * 1.04, R * (h === 'bob' ? .4 : .02)); g.bezierCurveTo(-w * 1.26, -R * .7, -R * .7, top - R * .2, X, top - R * .16); g.bezierCurveTo(R * .7, top - R * .2, w * 1.26, -R * .7, w * 1.04, R * (h === 'bob' ? .4 : .02)); g.quadraticCurveTo(w * .98, -R * .2, w * .82 + X * .3, -R * .36); g.quadraticCurveTo(R * .4 + X, -R * .26, X, -R * .32); g.quadraticCurveTo(-R * .4 + X, -R * .26, -w * .82 + X * .3, -R * .36); g.quadraticCurveTo(-w * .98, -R * .2, -w * 1.04, R * (h === 'bob' ? .4 : .02)); g.closePath(); paint(g, c, OL); g.lineWidth = 5; g.strokeStyle = shade6(c, -.3); g.beginPath(); for (const i of [-.44, -.16, .2, .5]) { g.moveTo(X + i * R, -R * .3); g.lineTo(X + i * R * .92, -R * .56); } g.stroke(); gloss(X, -R * .24, 3.9, 5.0, R * .78); if (h === 'pigtails') for (const d of [-1, 1]) { ell(g, d * w * .99, -R * .16, 17, 17); paint(g, L.trim || '#ff4f8b', 6); } }
  else { // centre parting, for braids, buns and long hair
    g.moveTo(-w * 1.04, R * .1); g.bezierCurveTo(-w * 1.22, -R * .66, -R * .7, top - R * .2, X, top - R * .14); g.bezierCurveTo(R * .7, top - R * .2, w * 1.22, -R * .66, w * 1.04, R * .1); g.bezierCurveTo(w * .98, -R * .3, R * .6 + X, -R * .52, X * 1.6, -R * .8); g.bezierCurveTo(-R * .6 + X, -R * .52, -w * .98, -R * .3, -w * 1.04, R * .1); g.closePath(); paint(g, c, OL); g.lineWidth = 5; g.strokeStyle = shade6(c, -.35); g.beginPath(); g.moveTo(X * 1.6, -R * .8); g.quadraticCurveTo(X * 1.3, top, X, top - R * .13); g.stroke(); gloss(X - R * .2, -R * .3, 3.7, 4.4, R * .78);
    if (L.extras?.includes('jasmine') && h !== 'bun') { const s = p.dir > 0 ? -1 : 1; for (let i = 0; i < 6; i++) { const a = -2.0 + i * .27, x = s * -Math.cos(a) * -1, q = s > 0 ? Math.cos(-.95 + i * .2) : -Math.cos(-.95 + i * .2); ell(g, q * R * 1.1, Math.sin(-.95 + i * .24) * R * 1.02, 12, 12); paint(g, '#fffdf2', 4); } } }
}
function hat(g, L, p, R, yw) {
  const h = L.hat; if (!h) return; const X = yw * R * .1, t = -R * .62; g.lineJoin = 'round';
  if (h === 'hardhat') { g.beginPath(); g.moveTo(-R * .92 + X, t); g.bezierCurveTo(-R * .9 + X, t - R * .98, R * .9 + X, t - R * .98, R * .92 + X, t); g.closePath(); paint(g, '#ffc61a', OL); g.beginPath(); g.moveTo(X - 15, t - R * .72); g.quadraticCurveTo(X, t - R * .8, X + 15, t - R * .72); g.lineTo(X + 17, t); g.lineTo(X - 17, t); g.closePath(); paint(g, '#ffdf6b', 5); g.beginPath(); g.roundRect(-R * 1.12 + X * 2, t - 12, R * 2.24, 26, 13); paint(g, '#ffb000', OL); }
  if (h === 'cap') { const d = p.dir; g.beginPath(); g.moveTo(-R * .98 + X, t + 12); g.bezierCurveTo(-R * .98 + X, t - R * .86, R * .98 + X, t - R * .86, R * .98 + X, t + 12); g.quadraticCurveTo(X, t - 14, -R * .98 + X, t + 12); paint(g, L.hatC || '#e8364f', OL); g.beginPath(); g.moveTo(X - d * R * .2, t - 2); g.quadraticCurveTo(X + d * R * 1.2, t - 30, X + d * R * 1.6, t + 30); g.quadraticCurveTo(X + d * R * .9, t + 14, X - d * R * .2, t + 14); g.closePath(); paint(g, shade(L.hatC || '#e8364f', -.25), OL); ell(g, X, t - R * .64, 11, 8); paint(g, '#fff', 5); }
  if (h === 'crown') { g.beginPath(); g.moveTo(-R * .66 + X, t - 6); g.lineTo(-R * .78 + X, t - R * .66); g.lineTo(-R * .34 + X, t - R * .32); g.lineTo(X, t - R * .84); g.lineTo(R * .34 + X, t - R * .32); g.lineTo(R * .78 + X, t - R * .66); g.lineTo(R * .66 + X, t - 6); g.quadraticCurveTo(X, t + 14, -R * .66 + X, t - 6); paint(g, '#ffcb2e', OL); for (const [x, c] of [[-.4, '#e8364f'], [0, '#1fb6c9'], [.4, '#e8364f']]) { ell(g, x * R + X, t - 26, 10, 12); paint(g, c, 4); } }
  if (h === 'santa') { const s = -p.dir; g.beginPath(); g.moveTo(-R * .9 + X, t); g.bezierCurveTo(-R * .7 + X, t - R * .9, X + s * R * .5, t - R * 1.1, X + s * R * 1.24 - (p.hair || 0) * 30, t - R * .3); g.bezierCurveTo(X + s * R * .8, t - R * .6, R * .9 + X, t - R * .3, R * .9 + X, t); g.closePath(); paint(g, '#e3203c', OL); g.beginPath(); g.roundRect(-R * 1.02 + X, t - 18, R * 2.04, 42, 21); paint(g, '#fffdf6', OL); ell(g, X + s * R * 1.26 - (p.hair || 0) * 30, t - R * .24, 24, 24); paint(g, '#fffdf6', 6); }
  if (h === 'party') { g.beginPath(); g.moveTo(-R * .46 + X, t - 10); g.lineTo(X + 8, t - R * 1.16); g.lineTo(R * .5 + X, t - 10); g.quadraticCurveTo(X, t + 12, -R * .46 + X, t - 10); paint(g, '#18b6c8', OL); g.save(); g.clip(); g.lineWidth = 18; g.strokeStyle = '#ffd23f'; g.beginPath(); for (let i = 0; i < 4; i++) { g.moveTo(-R + X, t - i * 46); g.lineTo(R + X, t - 50 - i * 46); } g.stroke(); g.restore(); star(g, X + 8, t - R * 1.16, 26, 11, 5, .2); paint(g, '#ff4f8b', 6); }
  if (h === 'chef') { g.beginPath(); g.moveTo(-R * .64 + X, t); g.lineTo(-R * .7 + X, t - R * .42); g.bezierCurveTo(-R * 1.24 + X, t - R * .62, -R * .74 + X, t - R * 1.2, -R * .3 + X, t - R * .92); g.bezierCurveTo(-R * .1 + X, t - R * 1.34, R * .5 + X, t - R * 1.2, R * .4 + X, t - R * .92); g.bezierCurveTo(R * .9 + X, t - R * 1.1, R * 1.2 + X, t - R * .56, R * .7 + X, t - R * .42); g.lineTo(R * .64 + X, t); g.quadraticCurveTo(X, t + 14, -R * .64 + X, t); paint(g, '#ffffff', OL); }
}

// ---------- the ones who are not human
function brainHead(g, L, p, R, yw, T) {
  const c = L.skin, dk = shade(c, -.22), w = p.breath ? 1 + p.breath * .012 : 1; g.scale(w, 1 / w);
  const path = () => { g.beginPath(); g.moveTo(0, -R * .92); g.bezierCurveTo(R * .36, -R * 1.12, R * .84, -R * .94, R * .9, -R * .56); g.bezierCurveTo(R * 1.2, -R * .4, R * 1.2, R * .1, R * 1.0, R * .24); g.bezierCurveTo(R * 1.02, R * .62, R * .6, R * .82, R * .3, R * .72); g.quadraticCurveTo(0, R * .92, -R * .3, R * .72); g.bezierCurveTo(-R * .6, R * .82, -R * 1.02, R * .62, -R * 1.0, R * .24); g.bezierCurveTo(-R * 1.2, R * .1, -R * 1.2, -R * .4, -R * .9, -R * .56); g.bezierCurveTo(-R * .84, -R * .94, -R * .36, -R * 1.12, 0, -R * .92); g.closePath(); };
  path(); g.fillStyle = c; g.fill(); g.save(); path(); g.clip(); g.fillStyle = 'rgba(120,0,70,.16)'; g.beginPath(); g.ellipse(-R * .3, -R * .26, R * 1.24, R * 1.12, 0, 0, TAU); g.rect(R * 2, -R * 2, -R * 4, R * 4); g.fill('evenodd'); g.lineWidth = 8; g.lineCap = 'round'; g.strokeStyle = dk; g.beginPath(); g.moveTo(yw * 10, -R * .96); g.quadraticCurveTo(yw * 22 + 8, -R * .7, yw * 18, -R * .46);
  for (const d of [-1, 1]) { g.moveTo(d * R * .3, -R * .92); g.quadraticCurveTo(d * R * .52, -R * .7, d * R * .3, -R * .54); g.moveTo(d * R * .98, -R * .4); g.quadraticCurveTo(d * R * .66, -R * .46, d * R * .7, -R * .7); g.moveTo(d * R * 1.1, R * .08); g.quadraticCurveTo(d * R * .78, 0, d * R * .84, -R * .22); g.moveTo(d * R * .92, R * .46); g.quadraticCurveTo(d * R * .72, R * .34, d * R * .78, R * .2); g.moveTo(d * R * .4, R * .74); g.quadraticCurveTo(d * R * .42, R * .58, d * R * .6, R * .56); } g.stroke(); g.restore(); path(); paint(g, null, OL);
  for (const d of [-1, 1]) { const f = d * yw, x = yw * R * .34 + d * R * .33, k = 1 - Math.max(0, f) * .16; eye(g, x, -R * .06 + p.pitch * R * .14, R * .27 * k, R * .33, d, p, c, R, T); } mouth(g, yw * R * .4, R * .43 + p.pitch * R * .1, R * .96, p); hat(g, { ...L, hat: L.hat || 'hardhat' }, p, R * .88, yw);
  const q = { ...p }; g.save(); g.translate(0, -R * .06); for (const d of [-1, 1]) { const x = yw * R * .34 + d * R * .33, y = p.pitch * R * .14 - R * .4 - q.browY * R * .1, a = q.browA * R * .12; g.beginPath(); g.moveTo(x - d * R * .2, y + a); g.quadraticCurveTo(x, y - 8, x + d * R * .2, y - a * .6); g.lineWidth = 12; g.lineCap = 'round'; g.strokeStyle = INK; g.stroke(); } g.restore();
}
function robotHead(g, L, p, R, yw, T) {
  const c = L.topC, X = yw * 16; g.lineWidth = 9; g.strokeStyle = INK; g.beginPath(); g.moveTo(0, -R * .9); g.quadraticCurveTo(-(p.hair || 0) * 20, -R * 1.2, -(p.hair || 0) * 34, -R * 1.36); g.stroke(); ell(g, -(p.hair || 0) * 34, -R * 1.42, 17, 17); paint(g, Math.sin(T * 6) > 0 ? '#ff5a5f' : '#ffd23f', 6);
  for (const d of [-1, 1]) { g.beginPath(); g.roundRect(d * R * 1.02 - 15, -R * .26, 30, R * .56, 10); paint(g, '#8d9ab2', OL); } g.beginPath(); g.roundRect(-R * 1.02, -R * .92, R * 2.04, R * 1.86, R * .42); paint(g, c, OL); g.save(); g.clip(); g.fillStyle = 'rgba(20,10,50,.15)'; g.fillRect(R * .5, -R, R, R * 2); g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.ellipse(-R * .56, -R * .72, R * .3, 12, -.3, 0, TAU); g.fill(); g.restore();
  g.beginPath(); g.roundRect(-R * .8 + X, -R * .6, R * 1.6, R * 1.24, R * .28); paint(g, '#13203f', 7); g.save(); g.clip(); const col = p.browA > .4 ? '#ff5a5f' : p.smile < -.3 ? '#7fa8ff' : '#52f0ff'; g.fillStyle = g.strokeStyle = col; g.lineCap = 'round';
  for (const d of [-1, 1]) { const x = X * 1.5 + d * R * .34 + p.gx * 12, y = -R * .16 + p.pitch * 12 + p.gy * 8; if (p.eye === 'heart') { heart(g, x, y, 30); g.fill(); } else if (p.eye === 'happy' || p.lid > .9) { g.lineWidth = 12; g.beginPath(); g.moveTo(x - 24, y + 6); g.quadraticCurveTo(x, y + (p.eye === 'happy' ? -26 : 20), x + 24, y + 6); g.stroke(); } else if (p.eye === 'x' || p.eye === 'spiral') { g.lineWidth = 11; g.beginPath(); g.moveTo(x - 18, y - 18); g.lineTo(x + 18, y + 18); g.moveTo(x + 18, y - 18); g.lineTo(x - 18, y + 18); g.stroke(); } else { g.save(); g.translate(x, y); g.beginPath(); g.roundRect(-19 * p.pup, -28 * (1 - p.lid * .8), 38 * p.pup, 56 * (1 - p.lid * .8), 16); g.fill(); g.fillStyle = '#13203f'; if (Math.abs(p.browA) > .2) { g.beginPath(); g.moveTo(-40, -44); g.lineTo(40, -44); g.lineTo(40, -26 - d * p.browA * 16); g.lineTo(-40, -26 + d * p.browA * 16); g.fill(); } g.restore(); g.fillStyle = col; } }
  g.lineWidth = 9; g.beginPath(); const o = p.open; if (o > .05) for (let i = -8; i <= 8; i++) g.lineTo(X * 1.5 + i * 8, R * .36 + Math.sin(i * 1.3 + T * 30) * o * 26 * (1 - Math.abs(i) / 11)); else { g.moveTo(X * 1.5 - 44, R * .36 - p.smile * 14); g.quadraticCurveTo(X * 1.5, R * .36 + p.smile * 20, X * 1.5 + 44, R * .36 - p.smile * 14); } g.stroke(); g.restore(); hat(g, L, p, R, yw);
}
const FUR = { tiger: { c: '#f79a2b', m: '#fff3df', n: '#e8506a' }, cat: { c: '#6f7690', m: '#e9edf6', n: '#ff8fa6' }, dog: { c: '#d8a066', m: '#fff1dc', n: INK }, monkey: { c: '#8a5a3c', m: '#f0c79c', n: '#6a3c28' }, elephant: { c: '#9aa7bd', m: '#9aa7bd', n: '#9aa7bd' }, crow: { c: '#2b2a45', m: '#2b2a45', n: '#4a4a60' } };
export const furOf = k => FUR[k]?.c;
function beast(g, L, p, R, yw, T) {
  const k = L.kind, F = FUR[k], c = L.skin || F.c, m = F.m, X = yw * R * .4, py = p.pitch * R * .18, sway = (p.hair || 0);
  // ears
  for (const d of [-1, 1]) { const s = 1 - Math.max(0, d * yw) * .3; if (k === 'elephant') { g.beginPath(); g.moveTo(d * R * .7, -R * .7); g.bezierCurveTo(d * R * (2.1 * s) + sway * 20 * d, -R * 1.2, d * R * (2.2 * s) + sway * 34 * d, R * .5, d * R * .8, R * .4); g.closePath(); paint(g, c, OL); g.beginPath(); g.moveTo(d * R * .9, -R * .5); g.bezierCurveTo(d * R * (1.8 * s), -R * .84, d * R * (1.86 * s), R * .26, d * R * .9, R * .2); g.closePath(); paint(g, '#f2b8c6', 0); } else if (k === 'dog') { g.beginPath(); g.moveTo(d * R * .5, -R * .92); g.bezierCurveTo(d * R * 1.5, -R * 1.1, d * R * 1.5 + sway * 20, R * .1, d * R * 1.06 + sway * 26, R * .28); g.bezierCurveTo(d * R * .8, 0, d * R * .9, -R * .5, d * R * .5, -R * .92); paint(g, shade(c, -.32), OL); } else if (k === 'monkey') { ell(g, d * R * 1.06 * s, -R * .04, R * .34 * s, R * .36); paint(g, c, OL); ell(g, d * R * 1.06 * s, -R * .02, R * .2 * s, R * .22); paint(g, m, 0); } else if (k !== 'crow') { const cat = k === 'cat'; g.beginPath(); g.moveTo(d * R * .34, -R * .9); if (cat) { g.lineTo(d * R * .86 * s, -R * 1.5); g.lineTo(d * R * .98, -R * .5); } else g.bezierCurveTo(d * R * .4, -R * 1.5, d * R * 1.26 * s, -R * 1.42, d * R * .98, -R * .56); g.closePath(); paint(g, c, OL); g.beginPath(); if (cat) { g.moveTo(d * R * .5, -R * .94); g.lineTo(d * R * .8 * s, -R * 1.28); g.lineTo(d * R * .88, -R * .72); } else g.ellipse(d * R * .76 * s, -R * .98, R * .19, R * .24, d * .5, 0, TAU); g.closePath(); paint(g, '#ffc4b4', 0); } }
  headPath(g, { face: k === 'crow' ? 'round' : 'wide' }, R, yw); g.fillStyle = c; g.fill(); g.save(); headPath(g, { face: k === 'crow' ? 'round' : 'wide' }, R, yw); g.clip();
  if (k === 'monkey') { g.fillStyle = m; for (const d of [-1, 1]) { ell(g, X + d * R * .34, -R * .1 + py, R * .4, R * .46); g.fill(); } ell(g, X, R * .5 + py, R * .76, R * .52); g.fill(); }
  if (k === 'tiger' || k === 'cat') { g.fillStyle = INK; for (const d of [-1, 1]) for (const [y, l] of [[-.18, .34], [.12, .4], [.42, .3]]) { g.beginPath(); g.moveTo(d * R * 1.1, y * R - 14); g.quadraticCurveTo(d * R * (1.02 - l * .5), y * R - 4, d * R * (1.06 - l) + X * .3, y * R + 4); g.quadraticCurveTo(d * R * (1.02 - l * .5), y * R + 12, d * R * 1.1, y * R + 16); g.fill(); } for (const x of [-.24, 0, .24]) { g.beginPath(); g.moveTo(x * R - 12 + X * .5, -R * 1.1); g.lineTo(x * R + 12 + X * .5, -R * 1.1); g.lineTo(x * R * .7 + X * .7, -R * (x ? .66 : .52)); g.fill(); } }
  if (k !== 'elephant' && k !== 'crow' && k !== 'monkey') { g.fillStyle = m; ell(g, X, R * .54 + py, R * .56, R * .42); g.fill(); if (k === 'tiger') for (const d of [-1, 1]) { ell(g, X + d * R * .38, -R * .42 + py, R * .16, R * .1, d * -.2); g.fill(); } if (k === 'dog') { ell(g, X + R * .36, -R * .1 + py, R * .34, R * .42); g.globalAlpha = .9; g.fillStyle = shade(c, -.32); g.fill(); g.globalAlpha = 1; } }
  g.fillStyle = 'rgba(60,10,60,.13)'; g.beginPath(); g.ellipse(-R * .26, -R * .14, R * 1.2, R * 1.2, 0, 0, TAU); g.rect(R * 2, -R * 2, -R * 4, R * 4); g.fill('evenodd'); g.restore(); headPath(g, { face: k === 'crow' ? 'round' : 'wide' }, R, yw); paint(g, null, OL);
  for (const d of [-1, 1]) { const [x0, y, z] = eyeAt(p, R, yw, d), x = k === 'elephant' ? x0 + d * R * .1 : x0; eye(g, x, y - R * (k === 'elephant' ? .12 : .04), R * .19 * z, R * .24, d, p, k === 'monkey' ? m : c, R, T); }
  if (k === 'crow') { const o = p.open * R * .34, bx = X * 1.3, d = yw < -.05 ? -1 : 1, l = R * (.5 + Math.abs(yw) * .7); g.beginPath(); g.moveTo(bx - R * .26, R * .2 + py); g.quadraticCurveTo(bx + d * l * .7, R * .3 + py + o * .3, bx + d * l, R * .52 + py + o * .9); g.quadraticCurveTo(bx, R * .7 + py + o, bx - R * .22, R * .42 + py + o * .5); g.closePath(); paint(g, '#8a2a3a', 6); g.beginPath(); g.moveTo(bx - R * .28, R * .3 + py); g.quadraticCurveTo(bx - R * .1, R * .02 + py, bx + R * .24 * d, R * .1 + py); g.quadraticCurveTo(bx + d * l, R * .2 + py - o * .2, bx + d * l * 1.12, R * .52 + py - o * .3); g.quadraticCurveTo(bx + d * l * .4, R * .4 + py, bx - R * .28, R * .42 + py); g.closePath(); paint(g, '#ffb52e', OL); }
  else if (k === 'elephant') { mouth(g, X * .8, R * .66 + py, R * .8, p); const s = T * 2.2, tx = X * .86, sw = Math.sin(s) * 10 - sway * 26; g.lineCap = 'round'; for (const [w, col] of [[R * .5 + 14, INK], [R * .5, c]]) { g.beginPath(); g.moveTo(tx, R * .3 + py); g.bezierCurveTo(tx, R * .66 + py, tx - 10 + sw, R * .96, tx + 34 * p.dir + sw * 2, R * 1.34 - p.open * 20); g.lineWidth = w * .72; g.strokeStyle = col; g.stroke(); } g.lineWidth = 5; g.strokeStyle = INK; g.globalAlpha = .4; g.beginPath(); for (let i = 0; i < 4; i++) { const y = R * (.42 + i * .2) + py; g.moveTo(tx - R * .14 + sw * i * .3, y); g.quadraticCurveTo(tx + sw * i * .3, y + 9, tx + R * .14 + sw * i * .3, y); } g.stroke(); g.globalAlpha = 1; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(X + d * R * .34, R * .48 + py); g.quadraticCurveTo(X + d * R * .52, R * .84 + py, X + d * R * .3, R * .96 + py); g.quadraticCurveTo(X + d * R * .34, R * .7 + py, X + d * R * .2, R * .54 + py); g.closePath(); paint(g, '#fffbe8', 6); } }
  else { const ny = R * .26 + py, nx = X * 1.35; mouth(g, X * 1.15, R * .56 + py, R * .92, p); g.beginPath(); if (k === 'monkey') { ell(g, nx - 13, ny + 4, 7, 9); paint(g, F.n, 0); ell(g, nx + 13, ny + 4, 7, 9); paint(g, F.n, 0); } else { g.moveTo(nx - R * .17, ny - 12); g.quadraticCurveTo(nx, ny - 22, nx + R * .17, ny - 12); g.quadraticCurveTo(nx + R * .12, ny + 16, nx, ny + 20); g.quadraticCurveTo(nx - R * .12, ny + 16, nx - R * .17, ny - 12); g.closePath(); paint(g, F.n, 6); } if (k === 'tiger' || k === 'cat') { g.lineWidth = 4.5; g.strokeStyle = INK; g.beginPath(); for (const d of [-1, 1]) for (const i of [-1, 0, 1]) { g.moveTo(X + d * R * .42, R * .46 + py + i * 12); g.lineTo(X + d * R * 1.16, R * .42 + py + i * 26 + Math.sin(T * 3 + i) * 3); } g.stroke(); } }
  if (L.extras?.includes('specs') || L.extras?.includes('shades')) specs(g, L, p, R, yw); hat(g, L, p, R, yw); brows(g, { ...L, browC: INK, browW: 12 }, p, R, yw);
}
function tail(g, L, p, J, T) {
  const h = J.hip, d = -p.dir, w = Math.sin(T * 3) * 18 + (p.hair || 0) * 30, c = L.skin || FUR[L.kind].c, cv = [h[0] + d * 40, h[1] + 20, h[0] + d * (190 + w), h[1] + 120, h[0] + d * (200 - w), h[1] - 90 + w]; tube(g, cv, 30 + OL * 2, INK); tube(g, cv, 30, c); if (L.kind === 'tiger') for (const t of [.45, .62, .78, .97]) { const q = cut(cv, t); ell(g, q[4], q[5], 16, t > .9 ? 17 : 7, Math.atan2(q[5] - q[3], q[4] - q[2]) + Math.PI / 2); paint(g, INK, 0); }
}
function ghost(g, L, p, J, T) {
  const f = Math.sin(T * 2.2) * 14 - 40; g.translate(p.hx, f); const w = 170, h = 560, pt = () => { g.beginPath(); g.moveTo(-w, -40); g.bezierCurveTo(-w - 10, -h * .7, -w * .9, -h - 90, 0, -h - 90); g.bezierCurveTo(w * .9, -h - 90, w + 10, -h * .7, w, -40); for (let i = 0; i < 5; i++) { const x0 = w - i * w * .4, x1 = x0 - w * .4; g.quadraticCurveTo((x0 + x1) / 2, (i % 2 ? -86 : 6) + Math.sin(T * 4 + i) * 10, x1, -40); } g.closePath(); };
  pt(); paint(g, '#f7f5ff', OL); g.save(); pt(); g.clip(); g.fillStyle = 'rgba(90,70,200,.16)'; g.beginPath(); g.ellipse(-60, -h * .6, w * 1.1, h * .9, 0, 0, TAU); g.rect(500, -900, -1000, 1000); g.fill('evenodd'); g.restore();
  const D = J.D; for (const s of ['L', 'R']) { const S = [s === 'L' ? -w * .8 : w * .8, -h * .62], hx = S[0] + (s === 'L' ? p.lx : p.rx) * 170, hy = S[1] + (s === 'L' ? p.ly : p.ry) * 130, c = [S[0], S[1], (S[0] + hx) / 2, Math.max(S[1], hy) + 10, hx, hy]; tube(g, c, 56 + OL * 2, INK); tube(g, c, 56, '#f7f5ff'); ell(g, S[0] + (s === 'L' ? 20 : -20), S[1], 34, 32); paint(g, '#f7f5ff', 0); }
  g.translate(0, -h * .86); const R = 150; for (const d of [-1, 1]) { const [x, y, z] = eyeAt(p, R, p.yaw, d); eye(g, x, y, R * .2 * z, R * .28, d, p, '#f7f5ff', R, T); } mouth(g, p.yaw * R * .5, R * .5, R, p); hat(g, L, p, 134, p.yaw); brows(g, { browC: INK }, p, R, p.yaw);
}

// ---------- shapes other files use too
export function heart(g, x, y, r) { g.beginPath(); g.moveTo(x, y + r * .95); g.bezierCurveTo(x - r * 1.7, y - r * .1, x - r * .9, y - r * 1.25, x, y - r * .42); g.bezierCurveTo(x + r * .9, y - r * 1.25, x + r * 1.7, y - r * .1, x, y + r * .95); g.closePath(); }
export function star(g, x, y, a, b, n = 5, r = 0) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const q = i % 2 ? b : a, z = r - Math.PI / 2 + i * Math.PI / n; g.lineTo(x + Math.cos(z) * q, y + Math.sin(z) * q); } g.closePath(); }
