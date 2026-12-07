/* One Breath: the game itself, with no graphics (it also runs in Node for the tests).
   World axes: y up, the sniper's nest at the origin looking toward -z, metres. */

export const EYE = { x: 0, y: 13.6, z: 0 };
export const V0 = 600, GRAV = 9.81, DRAG = 0.00045, ZERO = 100;

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const hyp = Math.hypot;

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* ---------------- the outpost ---------------- */
export const CONTAINER = { l: 6.06, h: 2.59, w: 2.44 };
export function layout() {
  const it = [];
  const building = (id, x, z, w, d, h, mat, o = {}) => it.push({ t: 'building', id, x, z, w, d, h, mat, ...o });
  building('barracks', -27, -100, 14, 10, 6.8, 'beige', { floors: 2 });
  building('store', 24, -84, 12, 8, 3.8, 'plaster', { floors: 1 });
  building('warehouse', 32, -136, 22, 14, 7.2, 'iron', { floors: 1, big: true });
  building('hq', -6, -180, 22, 10, 6.4, 'beige', { floors: 2 });
  building('hut', -44, -134, 9, 7, 3.4, 'concrete', { floors: 1 });
  building('house', 22, -196, 12, 8, 7, 'plaster', { floors: 2 });
  const cont = (x, z, axis, y, color) => it.push({ t: 'container', x, z, axis, y, color });
  cont(-12, -126, 'x', 0, 0x7a3b2a); cont(-12.4, -126, 'x', CONTAINER.h, 0x2f4f63); cont(-14, -141, 'z', 0, 0x55603f);
  cont(12, -161, 'x', 0, 0x8a6a2c); cont(45, -104, 'z', 0, 0x2f4f63); cont(45, -110.4, 'z', 0, 0x7a3b2a);
  it.push({ t: 'tower', x: -42, z: -74, h: 8 }, { t: 'tower', x: 44, z: -166, h: 10 }, { t: 'tower', x: -30, z: -197, h: 9 });
  it.push({ t: 'watertank', x: -50, z: -170, h: 11 });
  it.push({ t: 'wall', x0: -60, z0: -216, x1: 60, z1: -215.4, h: 3 }, { t: 'wall', x0: -60, z0: -216, x1: -59.4, z1: -62, h: 2.4 }, { t: 'wall', x0: 59.4, z0: -216, x1: 60, z1: -62, h: 2.4 });
  it.push({ t: 'fence', x0: -59.4, x1: -8, z: -62 }, { t: 'fence', x0: 8, x1: 59.4, z: -62 });
  it.push({ t: 'truck', x: 9, z: -113, color: 0x4a5034 }, { t: 'truck', x: -34, z: -184, color: 0x6a5a3c });
  it.push({ t: 'car', x: -13, z: -80, ry: 0 });
  const bags = (x, z, len) => it.push({ t: 'sandbags', x, z, len });
  bags(-8.5, -66, 4.5); bags(8.5, -66, 4.5); bags(-4, -117, 3.4); bags(17, -122, 3.4); bags(-23, -153, 4.5); bags(4, -148, 4.5); bags(30, -178, 4);
  const barrier = (x, z) => it.push({ t: 'barrier', x, z });
  barrier(-4.6, -58); barrier(4.8, -73); barrier(-3.8, -93); barrier(4.2, -131);
  const prop = (m, x, z, y = 0, ry = 0, s = 1) => it.push({ t: 'prop', m, x, z, y, ry, s });
  for (const [x, z] of [[14.5, -96], [-18, -112], [27, -113], [-30, -160], [2.5, -135], [-36, -92]]) {
    prop('bigcrate', x, z, 0, 0.06, 1.25); prop('bigcrate', x + 0.1, z, 0.52, -0.1, 1.2); prop('crate', x + 1.4, z + 0.2, 0, 0.3, 1.4); prop('milcrate', x - 1.4, z + 0.1, 0, -0.2, 1.2);
    prop('ammobox', x + 0.1, z + 0.1, 1.04, 0.5, 1.5);
  }
  for (const [x, z] of [[-19.5, -95], [-19, -94.2], [18, -81], [35, -127.5], [36, -128.3], [-39, -131], [11, -174], [-1, -87], [52, -150]]) prop('barrel', x, z, 0, (x * 7) % 6, 1);
  for (const [x, z] of [[13.2, -118], [13.9, -117.6], [-17, -176], [6, -100]]) prop('jerrycan', x, z, 0, x % 3, 1.1);
  for (const [x, z] of [[-9, -101], [40, -92], [-48, -112], [18, -143]]) { prop('tyre', x, z, 0.08, 0, 1.4); prop('tyre', x + 0.05, z, 0.26, 1, 1.4); prop('tyre', x - 0.04, z, 0.44, 2, 1.4); }
  const barrel = (x, z, y = 0) => it.push({ t: 'redbarrel', x, y, z });
  barrel(-6.2, -123.5); barrel(11.6, -108.5); barrel(25.2, -122.5); barrel(-20.4, -91.5); barrel(40, -148); barrel(-3.5, -168); barrel(-37, -150); barrel(7.5, -68.5);
  for (const [x, z] of [[-10, -70], [10, -101], [-20, -145], [18, -153], [0, -191], [-38, -104], [40, -120]]) it.push({ t: 'lamp', x, z });
  it.push({ t: 'firepit', x: -5.5, z: -104 }, { t: 'tent', x: -40, z: -116 }, { t: 'tent', x: 40, z: -188 }, { t: 'flag', x: 3.5, z: -172 });
  return it;
}

/* solid things, as axis-aligned boxes: x0..x1, y0..y1, z0..z1, what they are made of, pen: a rifle round goes through */
export function collidersOf(items) {
  const C = [];
  const box = (x, y, z, w, h, d, mat, pen = false) => C.push({ x0: x - w / 2, y0: y, z0: z - d / 2, x1: x + w / 2, y1: y + h, z1: z + d / 2, mat, pen });
  for (const o of items) {
    switch (o.t) {
      case 'building':
        box(o.x, 0, o.z, o.w, o.h, o.d, o.mat === 'iron' ? 'metal' : 'concrete');
        box(o.x, o.h, o.z + o.d / 2 - 0.12, o.w, 0.55, 0.24, 'concrete'); box(o.x, o.h, o.z - o.d / 2 + 0.12, o.w, 0.55, 0.24, 'concrete');
        box(o.x - o.w / 2 + 0.12, o.h, o.z, 0.24, 0.55, o.d, 'concrete'); box(o.x + o.w / 2 - 0.12, o.h, o.z, 0.24, 0.55, o.d, 'concrete');
        break;
      case 'container': { const L = CONTAINER; box(o.x, o.y, o.z, o.axis === 'x' ? L.l : L.w, L.h, o.axis === 'x' ? L.w : L.l, 'metal'); break; }
      case 'tower':
        for (const sx of [-1.5, 1.5]) for (const sz of [-1.5, 1.5]) box(o.x + sx, 0, o.z + sz, 0.22, o.h, 0.22, 'wood', true);
        box(o.x, o.h - 0.18, o.z, 3.6, 0.18, 3.6, 'wood', true);
        box(o.x, o.h + 0.55, o.z + 1.7, 3.6, 0.5, 0.08, 'wood', true);
        box(o.x, o.h + 2.5, o.z, 4.2, 0.18, 4.2, 'metal');
        break;
      case 'watertank':
        for (const sx of [-1.8, 1.8]) for (const sz of [-1.8, 1.8]) box(o.x + sx, 0, o.z + sz, 0.25, o.h, 0.25, 'metal');
        box(o.x, o.h - 0.2, o.z, 5.6, 0.2, 5.6, 'metal'); box(o.x, o.h, o.z - 0.4, 3.6, 3.4, 3.6, 'metal');
        box(o.x, o.h + 0.4, o.z + 2.7, 5.6, 0.55, 0.06, 'metal');
        break;
      case 'wall': C.push({ x0: o.x0, y0: 0, z0: o.z0, x1: o.x1, y1: o.h, z1: o.z1, mat: 'concrete', pen: false }); break;
      case 'truck': box(o.x, 0.5, o.z - 2.1, 2.4, 2.2, 1.9, 'metal'); box(o.x, 0.7, o.z + 0.9, 2.5, 2.3, 4.0, 'cloth', true); box(o.x, 0.2, o.z, 2.2, 0.8, 6.2, 'metal'); break;
      case 'car': box(o.x, 0, o.z, 1.8, 1.55, 4.3, 'metal'); break;
      case 'sandbags': box(o.x, 0, o.z, o.len, 1.05, 0.55, 'sand'); break;
      case 'barrier': box(o.x, 0, o.z, 1.9, 1.0, 0.7, 'concrete'); break;
      case 'prop':
        if (o.m === 'bigcrate') box(o.x, o.y, o.z, 1.5, 0.52, 0.9, 'wood', true);
        else if (o.m === 'crate') box(o.x, o.y, o.z, 1.1, 0.5, 0.58, 'wood', true);
        else if (o.m === 'barrel') box(o.x, o.y, o.z, 0.58, 0.9, 0.58, 'metal');
        break;
      default:
    }
  }
  return C;
}

/* ---------------- contracts ---------------- */
// an actor: [kind, x, z, extras]. y: height of the floor they stand on; path: [x, z, wait] points walked in a loop
const g = (x, z, o = {}) => ({ kind: 'guard', x, z, ...o });
const h = (x, z, o = {}) => ({ kind: 'heavy', x, z, ...o });
const sn = (x, y, z, o = {}) => ({ kind: 'sniper', x, y, z, ...o });

export const MISSIONS = [
  {
    id: 'firstlight', name: 'First Light', sky: 'dusk', place: 'Outpost Kestrel · 05:48', wind: 0.8, ammo: 15,
    brief: 'Four sentries are changing shift. Clear them before they know you are there. A body in plain sight will be noticed.',
    goal: 'Eliminate all 4 sentries',
    actors: [
      g(-6, -71, { path: [[-6, -71, 3], [6, -71, 3]] }),
      g(24, -81.5, { y: 3.8, yaw: -0.5, look: true }),
      g(14.5, -105, { path: [[14.5, -103, 2], [14.5, -119, 4]] }),
      g(-42, -73.2, { y: 8, yaw: 0.3, look: true }),
    ],
    stars: [['Complete the contract', () => true], ['Two headshots', (s) => s.headshots >= 2], ['Never raise the alarm', (s) => !s.alarm]],
    hints: true,
  },
  {
    id: 'paymaster', name: 'The Paymaster', sky: 'day', place: 'Outpost Kestrel · 11:20', wind: 2.4, ammo: 18, target: true,
    brief: 'The man in the dark jacket pays these people. He walks from the headquarters to his car. If he reaches it, he is gone.',
    goal: 'Kill the paymaster before he reaches his car',
    actors: [
      { kind: 'officer', x: -4, z: -173, path: [[-4, -173, 5], [-2, -158, 1], [-1, -137, 7], [-2, -112, 1], [-9, -101, 7], [-10.5, -86, 1], [-11.4, -80, 0]], once: true, speed: 1.15 },
      h(-2.5, -171, { path: [[-2.5, -171, 5], [3, -165, 3]] }),
      g(-0.5, -135.5, { yaw: -1.4 }),
      g(-9, -99, { yaw: 1.3, look: true }),
      g(8, -70, { path: [[7, -70, 4], [-7, -70, 4]] }),
      g(-27, -97, { y: 6.8, look: true }),
      g(32, -131, { y: 7.2, look: true }),
    ],
    stars: [['Complete the contract', () => true], ['Headshot the paymaster', (s) => s.targetHead], ['Never raise the alarm', (s) => !s.alarm]],
  },
  {
    id: 'powderkeg', name: 'Powder Keg', sky: 'day', place: 'Fuel yard · 14:05', wind: 1.8, ammo: 12,
    brief: 'Nine fighters and a yard full of fuel drums. One round into a red drum can clear a whole squad. You do not have rounds to waste.',
    goal: 'Eliminate all 9 fighters',
    actors: [
      g(-5, -122.5, { yaw: 1.2 }), g(-7.8, -122.2, { yaw: -1.4 }), g(-6.4, -121.4, { yaw: 3 }),
      g(12.8, -107, { yaw: -2 }), g(10.5, -106.4, { yaw: 1 }),
      h(26.8, -121, { yaw: -2.4 }), g(23.6, -121.4, { yaw: 1.8 }),
      g(7, -70.5, { path: [[7.6, -70.4, 8], [2, -70.4, 4]] }),
      h(-2, -166.5, { yaw: 2.6, look: true }),
    ],
    stars: [['Complete the contract', () => true], ['Three kills with explosions', (s) => s.boomKills >= 3], ['Six shots or fewer', (s) => s.shots <= 6]],
  },
  {
    id: 'counter', name: 'Glint', sky: 'dusk', place: 'Outpost Kestrel · 18:32', wind: 2.8, ammo: 18, hunted: true,
    brief: 'They know a shooter is coming. Three marksmen are waiting. Watch for the flash of a scope, then be faster, or get down.',
    goal: 'Kill the 3 enemy snipers and their spotters',
    actors: [
      sn(44, 10, -164.8, { delay: 7 }), sn(26, 7.2, -130.2, { delay: 15 }), sn(-50, 11, -167.8, { delay: 24 }),
      g(-26, -96.5, { y: 6.8, look: true }), g(22, -193, { y: 7, look: true }), g(-3, -145, { path: [[-3, -144, 3], [10, -144, 3]] }),
    ],
    stars: [['Complete the contract', () => true], ['Never get hit', (s) => s.damage === 0], ['Headshot all three snipers', (s) => s.sniperHeads >= 3]],
  },
  {
    id: 'night', name: 'Night Watch', sky: 'night', place: 'Outpost Kestrel · 01:14', wind: 1.2, ammo: 18, thermal: true,
    brief: 'Thermal optic fitted (T switches it). They only see what the lamps show them, so shoot out the lamps and take them in the dark.',
    goal: 'Eliminate all 8 night guards',
    actors: [
      g(-8, -70.5, { path: [[-8, -70.5, 4], [8, -70.5, 4]] }), g(-4, -103, { yaw: -1.6 }), g(-7.4, -105, { yaw: 1.2 }),
      g(10, -97, { path: [[11, -98, 3], [20, -98, 3]] }), g(-20, -146.5, { path: [[-20, -146.5, 5], [-6, -146.5, 2]] }),
      h(18, -150, { yaw: 0.4, look: true }), g(-42, -73.2, { y: 8, look: true }), g(-6, -176, { y: 6.4, look: true }),
    ],
    stars: [['Complete the contract', () => true], ['Never raise the alarm', (s) => !s.alarm], ['Shoot out three lamps', (s) => s.lamps >= 3]],
  },
  {
    id: 'exchange', name: 'The Exchange', sky: 'dusk', place: 'Outpost Kestrel · 17:55', wind: 3.2, ammo: 18, hostages: true,
    brief: 'Two aid workers are kneeling in the yard. If the alarm sounds, their captors have eight seconds before they shoot. Hit no civilian.',
    goal: 'Free both hostages: kill every captor',
    actors: [
      { kind: 'civ', x: -1.5, z: -104.5, yaw: 0 }, { kind: 'civ', x: 1.2, z: -104.8, yaw: 0.2, model: 'pete' },
      g(-3.4, -105.8, { yaw: 0.9, captor: true }), g(3.3, -106, { yaw: -0.9, captor: true }), h(0, -108.4, { yaw: 0, captor: true }),
      g(24, -81.5, { y: 3.8, look: true }), g(-27, -97, { y: 6.8, look: true }), g(14.5, -112, { path: [[14.5, -103, 3], [14.5, -126, 3]] }), g(-8, -70, { path: [[-8, -70, 4], [8, -70, 4]] }),
    ],
    stars: [['Complete the contract', () => true], ['Every shot connects', (s) => s.shots > 0 && s.hits >= s.shots], ['Done within 75 seconds', (s) => s.time <= 75]],
  },
];

export const ENDLESS = { id: 'laststand', name: 'Last Stand', sky: 'dusk', place: 'Hold the ridge', wind: 1.5, ammo: Infinity, endless: true, actors: [], goal: 'Stop them reaching the gate', brief: 'They are coming for the ridge, wave after wave. Anyone who gets through the gate hurts you. Pick one perk after every wave. How long can you hold?', stars: [] };

// routes from the back of the outpost to the gate, with places to stop and shoot from (the 4th number)
const LANES = [
  [[-2, -214], [-2, -170], [-1, -150], [3, -146.6, 0, 1], [-1, -130], [-1, -100], [-4, -94.4, 0, 1], [-1, -80], [0, -50]],
  [[16, -214], [13, -192], [16, -168], [20, -150], [18, -123.6, 0, 1], [20, -100], [9, -78], [8.5, -68, 0, 1], [3, -50]],
  [[-22, -214], [-20, -190], [-23, -154.6, 0, 1], [-22, -135], [-19, -116], [-15, -92], [-8.5, -68, 0, 1], [-3, -50]],
  [[50, -190], [40, -176], [30, -179.6, 0, 1], [24, -160], [18, -140], [17, -123.6, 0, 1], [6, -100], [5, -74.4, 0, 1], [2, -50]],
  [[-52, -150], [-36, -145], [-24, -134], [-24, -120], [-12, -112], [-4, -118.6, 0, 1], [-7, -90], [-5, -50]],
];

export const UPGRADES = [
  { id: 'steady', name: 'Match stock', desc: 'Less scope sway', cost: [400, 900, 1800] },
  { id: 'lungs', name: 'Breath control', desc: 'Hold your breath longer', cost: [350, 800, 1500] },
  { id: 'bolt', name: 'Tuned bolt', desc: 'Faster bolt and reload', cost: [450, 1000, 2000] },
  { id: 'mag', name: 'Extended magazine', desc: '+2 rounds per level', cost: [500, 1200] },
  { id: 'optic', name: 'Variable optic', desc: 'More zoom: up to 12x, then 16x', cost: [700, 1600] },
  { id: 'armor', name: 'Plate carrier', desc: 'Take less damage', cost: [500, 1100, 2200] },
  { id: 'computer', name: 'Ballistic computer', desc: 'A dot shows where the round lands (drop and wind)', cost: [3000] },
  { id: 'suppressor', name: 'Suppressor', desc: 'Your shots no longer raise the alarm', cost: [2500] },
];

export const PERKS = [
  { id: 'explosive', name: 'Explosive rounds', desc: 'Every third shot detonates', max: 2 },
  { id: 'pierce', name: 'Tungsten core', desc: 'Rounds pass through bodies and cover', max: 1 },
  { id: 'bolt', name: 'Slick bolt', desc: 'Cycle 25% faster', max: 3 },
  { id: 'mag', name: 'Drum magazine', desc: '+4 rounds', max: 2 },
  { id: 'heal', name: 'Field dressing', desc: 'Restore all health', max: 99 },
  { id: 'vamp', name: 'Adrenaline', desc: 'Headshots restore 8 health', max: 2 },
  { id: 'focus', name: 'Dead calm', desc: 'Holding breath slows time', max: 1 },
  { id: 'bounty', name: 'Bounty', desc: '+30% score', max: 3 },
  { id: 'wire', name: 'Razor wire', desc: 'Attackers move 12% slower', max: 3 },
];

/* ---------------- ray tests ---------------- */
// the segment p + d * u (u in 0..1) against a box; returns [u, axis] or null
function segBox(p, d, b) {
  let t0 = 0, t1 = 1, axis = 1;
  const P = [p.x, p.y, p.z], D = [d.x, d.y, d.z], lo = [b.x0, b.y0, b.z0], hi = [b.x1, b.y1, b.z1];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(D[i]) < 1e-9) { if (P[i] < lo[i] || P[i] > hi[i]) return null; continue; }
    let a = (lo[i] - P[i]) / D[i], c = (hi[i] - P[i]) / D[i];
    if (a > c) { const s = a; a = c; c = s; }
    if (a > t0) { t0 = a; axis = i; }
    if (c < t1) t1 = c;
    if (t0 > t1) return null;
  }
  return [t0, axis];
}
// closest approach between the segment p→p+d and the segment a→b: [u along the first, distance]
export function segSeg(p, d, a, b) {
  const ex = b.x - a.x, ey = b.y - a.y, ez = b.z - a.z, rx = p.x - a.x, ry = p.y - a.y, rz = p.z - a.z;
  const A = d.x * d.x + d.y * d.y + d.z * d.z, E = ex * ex + ey * ey + ez * ez, F = ex * rx + ey * ry + ez * rz, C = d.x * rx + d.y * ry + d.z * rz, B = d.x * ex + d.y * ey + d.z * ez;
  let s = 0, t = 0;
  if (E < 1e-9) s = clamp(-C / A, 0, 1);
  else {
    const den = A * E - B * B;
    s = den > 1e-9 ? clamp((B * F - C * E) / den, 0, 1) : 0;
    t = (B * s + F) / E;
    if (t < 0) { t = 0; s = clamp(-C / A, 0, 1); } else if (t > 1) { t = 1; s = clamp((B - C) / A, 0, 1); }
  }
  return [s, hyp(rx + d.x * s - ex * t, ry + d.y * s - ey * t, rz + d.z * s - ez * t)];
}

export function lineOfSight(C, a, b) {
  const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  for (const c of C) { const r = segBox(a, d, c); if (r && r[0] > 0.002 && r[0] < 0.985) return false; }
  return true;
}

/* where the body is, for bullets. The renderer overrides this with the real bones (actor.bones). */
export function bodyOf(a) {
  if (a.bones) return a.bones;
  const k = a.kneel ? 0.72 : 1 - 0.34 * a.crouch, y = a.y;
  return {
    head: { x: a.x, y: y + 1.66 * k, z: a.z }, neck: { x: a.x, y: y + 1.5 * k, z: a.z },
    hips: { x: a.x, y: y + 0.98 * k, z: a.z }, feet: { x: a.x, y: y + 0.12, z: a.z },
  };
}

/* the muzzle direction for a scope zeroed at 100 m: a touch above the line of sight */
export function zeroed(dir) {
  const t = ZERO / V0, up = (0.5 * GRAV * t * t * 1.04) / ZERO;
  const v = { x: dir.x, y: dir.y + up, z: dir.z };
  const l = hyp(v.x, v.y, v.z); v.x /= l; v.y /= l; v.z /= l;
  return v;
}

function stepBullet(b, dt, wind) {
  const s = hyp(b.v.x, b.v.y, b.v.z), k = DRAG * s * dt;
  b.v.x += -b.v.x * k + wind * 1.15 * dt;
  b.v.y += -b.v.y * k - GRAV * dt;
  b.v.z += -b.v.z * k;
  return { x: b.v.x * dt, y: b.v.y * dt, z: b.v.z * dt };
}

/* ---------------- one run of a contract ---------------- */
export class Game {
  constructor(mission, opts = {}) {
    this.m = mission;
    this.R = rng(opts.seed ?? (Math.random() * 1e9) | 0);
    this.up = Object.assign({ steady: 0, lungs: 0, bolt: 0, mag: 0, optic: 0, armor: 0, computer: 0, suppressor: 0 }, opts.upgrades || {});
    this.perks = {};
    this.items = layout();
    this.C = collidersOf(this.items);
    this.barrels = this.items.filter((o) => o.t === 'redbarrel').map((o, i) => ({ ...o, i, alive: true }));
    this.lamps = this.items.filter((o) => o.t === 'lamp').map((o, i) => ({ ...o, i, y: 4.4, alive: true }));
    this.events = [];
    this.actors = [];
    this.bullets = [];
    this.t = 0;
    this.state = 'play';
    this.alarm = false;
    this.alarmAt = 0;
    this.heat = 0;
    this.score = 0;
    this.streak = 0;
    this.shotCount = 0;
    this.player = { hp: 100, duck: false, lastHit: -9 };
    this.stats = { shots: 0, hits: 0, kills: 0, headshots: 0, boomKills: 0, collaterals: 0, damage: 0, alarm: false, targetHead: false, sniperHeads: 0, lamps: 0, longest: 0, time: 0, civ: false };
    this.mag = this.magSize();
    this.reserve = mission.ammo === Infinity ? Infinity : mission.ammo - this.mag;
    this.boltT = 0; this.reloadT = 0;
    this.winT = 0;
    this.wave = 0; this.waveQueue = []; this.waveT = 0; this.awaitPerk = false;
    this.nextId = 1;
    for (const a of mission.actors) this.spawn(a);
    if (mission.endless) this.startWave();
  }

  emit(type, data = {}) { this.events.push({ type, t: this.t, ...data }); }
  drain() { const e = this.events; this.events = []; return e; }
  magSize() { return 5 + 2 * this.up.mag + 4 * (this.perks.mag || 0); }
  boltTime() { return 1.25 * (1 - 0.14 * this.up.bolt) * Math.pow(0.75, this.perks.bolt || 0); }
  reloadTime() { return 2.7 * (1 - 0.12 * this.up.bolt); }
  windAt(t = this.t) { return this.m.wind * (0.85 + 0.2 * Math.sin(t * 0.23) + 0.08 * Math.sin(t * 0.71)) * (this.m.windSign || 1); }

  spawn(def) {
    const R = this.R;
    const a = {
      id: this.nextId++, kind: def.kind, x: def.x, y: def.y || 0, z: def.z, yaw: def.yaw ?? 0,
      path: def.path || null, i: 0, wait: def.path ? def.path[0][2] : 0, once: !!def.once, speed: def.speed || 1.25,
      look: !!def.look, baseYaw: def.yaw ?? 0, phase: R() * 20, vx: 0, vz: 0,
      state: def.path ? 'walk' : 'idle', alive: true, hp: def.kind === 'heavy' ? 2 : 1,
      alertT: 0, aimT: 0, coolT: 0, crouch: 0, kneel: def.kind === 'civ', captor: !!def.captor, execT: 0,
      delay: def.delay ?? 0, model: def.model || null, bones: null, lane: def.lane || null, runner: !!def.runner, seen: false,
    };
    if (a.kind === 'sniper') { a.state = 'lurk'; a.yaw = Math.atan2(-a.x, -a.z); a.crouch = 0.35; }
    this.actors.push(a);
    this.emit('spawn', { actor: a });
    return a;
  }

  hostiles() { return this.actors.filter((a) => a.alive && a.kind !== 'civ'); }

  /* ---- shooting ---- */
  canFire() { return this.state === 'play' && !this.player.duck && this.boltT <= 0 && this.reloadT <= 0 && this.mag > 0 && !this.awaitPerk; }
  reload() {
    if (this.reloadT > 0 || this.mag >= this.magSize() || this.reserve <= 0 || this.state !== 'play') return false;
    this.reloadT = this.reloadTime(); this.boltT = 0;
    this.emit('reload', { dur: this.reloadT });
    return true;
  }
  newBullet(origin, dir) {
    const d = zeroed(dir);
    return { p: { ...origin }, v: { x: d.x * V0, y: d.y * V0, z: d.z * V0 }, origin: { ...origin }, age: 0, bodies: [], speedK: 1, done: false };
  }
  fire(origin, dir) {
    if (!this.canFire()) { if (this.state === 'play' && this.mag <= 0) this.reload(); return null; }
    this.mag--; this.shotCount++; this.stats.shots++;
    const b = this.newBullet(origin, dir);
    b.n = this.shotCount;
    b.explosive = this.perks.explosive && this.shotCount % (this.perks.explosive > 1 ? 2 : 3) === 0;
    this.bullets.push(b);
    if (this.mag > 0) this.boltT = this.boltTime(); else if (this.reserve > 0) { this.reloadT = this.reloadTime(); this.emit('reload', { dur: this.reloadT, auto: true }); }
    this.emit('shot', { bullet: b, quiet: !!this.up.suppressor });
    if (!this.up.suppressor) {
      this.heat += 1;
      for (const a of this.hostiles()) if (a.state === 'idle' || a.state === 'walk') a.coolT = Math.max(a.coolT, 1.6);
      if (this.heat >= 3.5 && !this.m.endless) this.raiseAlarm('gunfire');
    }
    return b;
  }

  /* follow a round from the muzzle without changing anything: what would it hit? (for the bullet camera and the
     ballistic computer) */
  predict(origin, dir, move = true) {
    const b = this.newBullet(origin, dir), out = { kills: [], point: null, time: 0, barrel: null };
    const dt = 0.006;
    for (let n = 0; n < 160 && !b.done; n++) {
      const d = stepBullet(b, dt, this.windAt(this.t + b.age));
      const hits = this.cast(b.p, d, b, move ? b.age : 0);
      let stop = false;
      for (const hit of hits) {
        const at = { x: b.p.x + d.x * hit.u, y: b.p.y + d.y * hit.u, z: b.p.z + d.z * hit.u };
        if (!out.point) { out.point = at; out.time = b.age + dt * hit.u; }
        if (hit.actor) {
          b.bodies.push(hit.actor.id);
          out.kills.push({ actor: hit.actor, zone: hit.zone, point: at, time: b.age + dt * hit.u, lethal: this.lethal(hit.actor, hit.zone), dist: hyp(at.x - origin.x, at.y - origin.y, at.z - origin.z) });
          if (b.bodies.length >= (this.perks.pierce ? 4 : 2)) stop = true;
        } else if (hit.barrel) { out.barrel = hit.barrel; out.point = at; out.time = b.age + dt * hit.u; stop = true; }
        else if (hit.lamp) stop = true;
        else if (!hit.box.pen && !(this.perks.pierce && hit.box.mat !== 'concrete')) { stop = true; if (!out.kills.length) out.point = at; }
        if (stop) break;
      }
      b.p.x += d.x; b.p.y += d.y; b.p.z += d.z; b.age += dt;
      if (stop || b.p.y < 0) { if (!out.point && b.p.y < 0) { out.point = { ...b.p, y: 0 }; out.time = b.age; } b.done = true; }
    }
    return out;
  }

  // everything the step p→p+d touches, nearest first
  cast(p, d, b, ahead = 0) {
    const hits = [];
    for (const c of this.C) { const r = segBox(p, d, c); if (r) hits.push({ u: r[0], box: c, axis: r[1] }); }
    for (const a of this.actors) {
      if (!a.alive || b.bodies.includes(a.id)) continue;
      const q = ahead ? { x: p.x - a.vx * ahead, y: p.y, z: p.z - a.vz * ahead } : p; // lead a walker
      if (Math.abs(q.z + d.z / 2 - a.z) > Math.abs(d.z) / 2 + 1.5) continue;
      const B = bodyOf(a);
      let best = null;
      const test = (zone, s, e, r) => { const [u, dist] = segSeg(q, d, s, e); if (dist < r && (!best || zone === 'head')) best = { u, zone, actor: a }; };
      test('legs', B.feet, B.hips, 0.19);
      test('body', B.hips, B.neck, 0.23);
      test('head', B.head, B.head, 0.145);
      if (best) hits.push(best);
    }
    for (const br of this.barrels) {
      if (!br.alive) continue;
      const [u, dist] = segSeg(p, d, { x: br.x, y: br.y + 0.1, z: br.z }, { x: br.x, y: br.y + 0.8, z: br.z });
      if (dist < 0.33) hits.push({ u, barrel: br });
    }
    for (const l of this.lamps) {
      if (!l.alive) continue;
      const [u, dist] = segSeg(p, d, l, l);
      if (dist < 0.3) hits.push({ u, lamp: l });
    }
    return hits.sort((x, y) => x.u - y.u);
  }

  lethal(a, zone) { return zone === 'head' || (zone === 'body' && (a.hp <= 1 || !!this.perks.pierce)) || (zone === 'legs' && a.hp <= 0.5); }

  updateBullets(dt) {
    for (const b of this.bullets) {
      let left = dt;
      while (left > 1e-6 && !b.done) {
        const s = Math.min(0.005, left); left -= s;
        const d = stepBullet(b, s, this.windAt());
        const hits = this.cast(b.p, d, b);
        if (d.y < 0 && b.p.y + d.y <= 0.02) hits.push({ u: clamp((b.p.y - 0.02) / -d.y, 0, 1), ground: true });
        hits.sort((x, y) => x.u - y.u);
        for (const hit of hits) {
          const at = { x: b.p.x + d.x * hit.u, y: b.p.y + d.y * hit.u, z: b.p.z + d.z * hit.u };
          this.impact(b, hit, at, d);
          if (b.done) { b.p = at; break; }
        }
        if (b.done) break;
        b.p.x += d.x; b.p.y += d.y; b.p.z += d.z; b.age += s;
        // a near miss: someone hears it crack past
        for (const a of this.actors) {
          if (!a.alive || a.kind === 'civ' || b.bodies.includes(a.id) || a.seen) continue;
          if (Math.abs(a.z - b.p.z) < 2 && hyp(a.x - b.p.x, a.y + 1.4 - b.p.y) < 2.2) { a.seen = true; this.alert(a, 2.6, 'nearmiss'); }
        }
        if (b.age > 1.4 || Math.abs(b.p.x) > 300 || b.p.z < -600 || b.p.y > 120) b.done = true;
      }
      if (b.done) this.finishBullet(b);
    }
    this.bullets = this.bullets.filter((b) => !b.done);
  }

  impact(b, hit, at, d) {
    const len = hyp(d.x, d.y, d.z) || 1, dir = { x: d.x / len, y: d.y / len, z: d.z / len };
    if (hit.actor) {
      const a = hit.actor;
      b.bodies.push(a.id);
      this.stats.hits += b.bodies.length === 1 && !b.counted ? 1 : 0; b.counted = true;
      if (a.kind === 'civ') { this.stats.civ = true; this.killActor(a, { dir, point: at, zone: hit.zone }); this.fail('You shot a civilian.'); b.done = true; return; }
      const lethal = this.lethal(a, hit.zone);
      this.emit('hit', { actor: a, zone: hit.zone, point: at, dir, lethal });
      if (lethal) this.kill(a, { b, zone: hit.zone, point: at, dir });
      else { a.hp -= hit.zone === 'legs' ? 0.5 : 1; a.coolT = 1; this.alert(a, 1.4, 'wounded'); }
      if (b.explosive) { this.explode(at, b); b.done = true; return; }
      if (b.bodies.length >= (this.perks.pierce ? 4 : 2)) b.done = true;
      return;
    }
    if (hit.barrel) { b.counted || this.stats.hits++; b.counted = true; this.explodeBarrel(hit.barrel, b); b.done = true; return; }
    if (hit.lamp) {
      hit.lamp.alive = false; this.stats.lamps++; if (!b.counted) { this.stats.hits++; b.counted = true; }
      this.emit('lamp', { lamp: hit.lamp, point: at }); b.done = true; return;
    }
    let n = { x: 0, y: 1, z: 0 }, mat = 'dirt';
    if (hit.box) {
      mat = hit.box.mat;
      n = { x: 0, y: 0, z: 0 }; const k = ['x', 'y', 'z'][hit.axis]; n[k] = dir[k] > 0 ? -1 : 1;
    }
    const key = hit.box || 'ground';
    if (b.last === key) return;
    b.last = key;
    this.emit('impact', { point: at, normal: n, mat, dir });
    const through = hit.box && (hit.box.pen || (this.perks.pierce && hit.box.mat !== 'concrete'));
    if (b.explosive && !through) { this.explode(at, b); b.done = true; return; }
    if (!through) {
      b.done = true;
      for (const a of this.actors) if (a.alive && a.kind !== 'civ' && hyp(a.x - at.x, a.y + 1 - at.y, a.z - at.z) < 6) this.alert(a, 3.2, 'impact');
    }
  }

  finishBullet(b) {
    if (!b.counted && this.state === 'play') { this.streak = 0; this.emit('miss'); }
  }

  explodeBarrel(br, b) {
    if (!br.alive) return;
    br.alive = false;
    this.emit('barrel', { barrel: br });
    this.explode({ x: br.x, y: br.y + 0.5, z: br.z }, b);
  }
  explode(at, b) {
    this.emit('explode', { point: at });
    for (const a of this.actors) {
      if (!a.alive) continue;
      const dx = a.x - at.x, dy = a.y + 1 - at.y, dz = a.z - at.z, dist = hyp(dx, dy, dz);
      if (dist > 5.5) continue;
      const dir = { x: dx / (dist || 1), y: 0.5, z: dz / (dist || 1) };
      if (a.kind === 'civ') { this.stats.civ = true; this.killActor(a, { dir, point: at, zone: 'body', blast: 1 }); this.fail('The blast killed a hostage.'); continue; }
      this.kill(a, { b, zone: 'body', point: { x: a.x, y: a.y + 1, z: a.z }, dir, blast: 1 - dist / 8 });
    }
    for (const br of this.barrels) if (br.alive && hyp(br.x - at.x, br.z - at.z) < 4.5 && Math.abs(br.y - at.y) < 3) { br.fuse = 0.16 + this.R() * 0.12; br.by = b; }
    if (!this.m.endless && this.hostiles().length) this.raiseAlarm('explosion');
  }

  killActor(a, o) {
    a.alive = false; a.state = 'dead'; a.deadAt = this.t; a.vx = a.vz = 0;
    this.emit('death', { actor: a, dir: o.dir, point: o.point, zone: o.zone, blast: o.blast || 0 });
  }

  kill(a, o) {
    if (!a.alive) return;
    const aware = this.alarm || a.alertT > 0 || a.state === 'combat';
    this.killActor(a, o);
    const st = this.stats, b = o.b;
    st.kills++;
    if (b && !b.counted) { st.hits++; b.counted = true; }
    const dist = b ? hyp(o.point.x - b.origin.x, o.point.y - b.origin.y, o.point.z - b.origin.z) : hyp(a.x, a.z);
    const tags = [];
    let pts = 100;
    if (o.blast) { st.boomKills++; pts += 150; tags.push('BLAST'); }
    else if (o.zone === 'head') { st.headshots++; pts += 150; tags.push('HEADSHOT'); if (this.perks.vamp) this.player.hp = Math.min(100, this.player.hp + 8 * this.perks.vamp); }
    if (dist > 100 && !o.blast) { pts += Math.round((dist - 80) * 1.5); tags.push(`${Math.round(dist)} m`); st.longest = Math.max(st.longest, Math.round(dist)); }
    else st.longest = Math.max(st.longest, Math.round(dist));
    if (b) { b.kills = (b.kills || 0) + 1; if (b.kills === 2 && !o.blast) { st.collaterals++; pts += 300; tags.push('COLLATERAL'); } else if (b.kills >= 3) { pts += 200; tags.push(`${b.kills}× MULTI`); } }
    if (!aware && !this.m.endless) { pts += 50; tags.push('UNSEEN'); }
    if (a.kind === 'sniper') { pts += 200; tags.push('COUNTER-SNIPE'); if (o.zone === 'head' && !o.blast) st.sniperHeads++; }
    if (a.kind === 'officer') { pts += 500; tags.push('TARGET DOWN'); if (o.zone === 'head' && !o.blast) st.targetHead = true; }
    if (!b || b.kills === 1) this.streak++;
    const mult = 1 + Math.min(2, 0.25 * (this.streak - 1));
    pts = Math.round(pts * mult * (1 + 0.3 * (this.perks.bounty || 0)));
    this.score += pts;
    this.emit('kill', { actor: a, pts, tags, mult, streak: this.streak, dist, zone: o.zone });
  }

  /* ---- the enemy ---- */
  alert(a, delay, why) {
    if (!a.alive || a.kind === 'civ' || this.m.endless || this.alarm || a.alertT > 0) return;
    if (a.kind === 'sniper') { a.state = 'aim'; a.aimT = 0; a.delay = 0; return; }
    a.alertT = delay; a.state = 'alert';
    this.emit('alert', { actor: a, why });
  }
  raiseAlarm(why) {
    if (this.alarm || this.m.endless || this.state !== 'play') return;
    this.alarm = true; this.stats.alarm = true; this.alarmAt = this.t;
    this.emit('alarm', { why });
    for (const a of this.hostiles()) {
      a.alertT = 0;
      if (a.captor) { a.execT = 8 + this.R() * 1.5; a.state = 'execute'; continue; }
      if (a.kind === 'officer') { a.state = 'flee'; a.speed = 3.9; continue; }
      if (a.kind === 'sniper') { if (a.state === 'lurk') a.delay = Math.min(a.delay, this.R() * 3); continue; }
      a.state = 'combat'; a.aimT = 0; a.coolT = 0.8 + this.R() * 3.5;
      a.coverAt = a.y > 0 ? null : this.findCover(a);
    }
    if (this.m.hostages) this.emit('message', { text: 'The captors are raising their rifles', bad: true });
  }
  findCover(a) {
    let best = null, bd = 16;
    for (const o of this.items) {
      let p = null;
      if (o.t === 'sandbags') p = { x: o.x + (this.R() - 0.5) * (o.len - 1), z: o.z - 0.75 };
      else if (o.t === 'barrier') p = { x: o.x, z: o.z - 0.8 };
      if (!p) continue;
      const d = hyp(p.x - a.x, p.z - a.z);
      if (d < bd && lineOfSight(this.C, { x: a.x, y: 0.4, z: a.z }, { x: p.x, y: 0.4, z: p.z }) && !this.actors.some((o2) => o2 !== a && o2.coverAt && hyp(o2.coverAt.x - p.x, o2.coverAt.z - p.z) < 0.9)) { best = p; bd = d; }
    }
    return best;
  }

  moveToward(a, x, z, speed, dt) {
    const dx = x - a.x, dz = z - a.z, d = hyp(dx, dz);
    if (d < 0.08) { a.vx = a.vz = 0; return true; }
    const s = Math.min(speed, d / dt);
    a.vx = (dx / d) * s; a.vz = (dz / d) * s;
    a.x += a.vx * dt; a.z += a.vz * dt;
    this.turn(a, Math.atan2(dx, dz), dt, 7);
    return false;
  }
  turn(a, yaw, dt, rate = 4) {
    let d = (yaw - a.yaw) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
    a.yaw += d * Math.min(1, rate * dt);
  }
  eyeOf(a) { return { x: a.x, y: a.y + (a.kneel ? 1.15 : 1.65 - 0.55 * a.crouch), z: a.z }; }

  lit(p) {
    if (this.m.sky !== 'night') return true;
    if (hyp(p.x + 5.5, p.z + 104) < 7) return true;
    return this.lamps.some((l) => l.alive && hyp(p.x - l.x, p.z - l.z) < 11);
  }

  // guards notice bodies in front of them
  lookForBodies(a) {
    const sight = this.m.sky === 'night' ? 26 : 30;
    for (const o of this.actors) {
      if (o.alive || o.found || o.deadAt === undefined || this.t - o.deadAt < 0.7) continue;
      const dx = o.x - a.x, dz = o.z - a.z, d = hyp(dx, dz);
      if (d > sight || Math.abs(o.y - a.y) > 6) continue;
      if (d > 3 && Math.cos(Math.atan2(dx, dz) - a.yaw) < 0.35) continue;
      if (!this.lit(o)) continue;
      if (!lineOfSight(this.C, this.eyeOf(a), { x: o.x, y: o.y + 0.3, z: o.z })) continue;
      o.found = true;
      this.alert(a, 3, 'body');
      return;
    }
  }

  enemyFire(a, accurate) {
    const P = this.player, sniper = a.kind === 'sniper';
    const eye = this.eyeOf(a);
    const dist = hyp(eye.x - EYE.x, eye.y - EYE.y, eye.z - EYE.z);
    let chance = sniper ? 0.95 : clamp(0.62 - dist / 420, 0.14, 0.5);
    if (accurate) chance = Math.min(0.85, chance * 1.8);
    const clear = lineOfSight(this.C, eye, { x: EYE.x, y: EYE.y + 0.1, z: EYE.z });
    const hit = clear && !P.duck && this.R() < chance;
    let dmg = 0;
    if (hit) {
      dmg = Math.round((sniper ? 48 : 8 + this.R() * 7) * (1 - 0.18 * this.up.armor) * (1 + 0.07 * Math.max(0, this.wave - 1)));
      P.hp -= dmg; P.lastHit = this.t; this.stats.damage += dmg;
    }
    this.emit('enemyFire', { actor: a, hit, dmg, sniper });
    if (P.hp <= 0) { P.hp = 0; this.fail(sniper ? 'An enemy sniper found you.' : 'You were overrun.'); }
  }

  updateActor(a, dt) {
    const R = this.R;
    a.vx = a.vz = 0;
    a.phase += dt;
    let crouch = a.kind === 'sniper' ? 0.35 : 0;
    if (a.coolT > 0 && (a.state === 'idle' || a.state === 'walk')) {
      a.coolT -= dt; // heard a shot: stop and look about
      this.turn(a, a.baseYaw + Math.sin(a.phase * 2.4) * 1.3, dt, 3);
      return;
    }
    switch (a.state) {
      case 'idle':
        this.turn(a, a.baseYaw + (a.look ? Math.sin(a.phase * 0.35) * 0.9 : Math.sin(a.phase * 0.2) * 0.12), dt, 2);
        break;
      case 'walk': {
        const p = a.path[a.i];
        if (a.wait > 0) { a.wait -= dt; if (a.wait <= 0) { a.i = a.once ? a.i + 1 : (a.i + 1) % a.path.length; if (a.once && a.i >= a.path.length) this.escaped(a); } break; }
        if (this.moveToward(a, p[0], p[1], a.speed, dt)) { a.wait = p[2] || 0.01; a.baseYaw = a.yaw; }
        break;
      }
      case 'alert':
        a.alertT -= dt;
        this.turn(a, Math.atan2(-a.x, -a.z), dt, 5);
        if (a.alertT <= 0) this.raiseAlarm('guard');
        break;
      case 'flee': {
        // the paymaster runs for the car
        if (!a.path) break;
        const p = a.path[Math.min(a.i, a.path.length - 1)];
        a.wait = 0;
        if (this.moveToward(a, p[0], p[1], a.speed, dt)) { a.i++; if (a.i >= a.path.length) this.escaped(a); }
        break;
      }
      case 'execute':
        this.turn(a, Math.atan2(-1.5 + (a.x > 0 ? 2.5 : 0) - a.x, -104.6 - a.z), dt, 4);
        a.execT -= dt;
        if (a.execT <= 0) {
          const v = this.actors.find((o) => o.alive && o.kind === 'civ');
          if (v) { this.emit('enemyFire', { actor: a, hit: false, dmg: 0, exec: true }); this.killActor(v, { dir: { x: v.x - a.x, y: 0, z: v.z - a.z }, point: { x: v.x, y: 1, z: v.z }, zone: 'body' }); this.fail('A hostage was executed.'); }
        }
        break;
      case 'combat': {
        if (a.coverAt && !this.moveToward(a, a.coverAt.x, a.coverAt.z, 4, dt)) break;
        this.turn(a, Math.atan2(-a.x, -a.z), dt, 6);
        if (a.aimT > 0) {
          a.aimT -= dt;
          if (a.aimT <= 0) { this.enemyFire(a); a.coolT = 1.6 + R() * 2.8; }
        } else {
          a.coolT -= dt;
          crouch = a.coolT > 0.5 ? (a.coverAt ? 1 : 0.7) : 0;
          if (a.coolT <= 0) { a.aimT = 1.1 + R() * 0.9; this.emit('enemyAim', { actor: a }); }
        }
        break;
      }
      case 'lurk': // an enemy sniper searching for you
        a.delay -= dt;
        this.turn(a, Math.atan2(-a.x, -a.z) + Math.sin(a.phase * 0.5) * 0.5, dt, 2);
        if (a.delay <= 0) { a.state = 'aim'; a.aimT = 0; this.emit('glint', { actor: a }); }
        break;
      case 'aim':
        this.turn(a, Math.atan2(-a.x, -a.z), dt, 8);
        a.aimT += dt;
        if (a.aimT > 3.6) { this.enemyFire(a); a.state = 'lurk'; a.delay = 3.5 + R() * 4; }
        break;
      case 'rush': { // Last Stand: along a lane to the gate
        const L = a.lane, p = L[a.i];
        const slow = Math.pow(0.88, this.perks.wire || 0);
        if (a.aimT > 0) {
          a.aimT -= dt; crouch = 0;
          this.turn(a, Math.atan2(-a.x, -a.z), dt, 8);
          if (a.aimT <= 0) { this.enemyFire(a); a.coolT = 1.2 + R() * 1.5; a.shots--; }
          break;
        }
        if (a.holding) {
          a.coolT -= dt; crouch = a.coolT > 0.4 ? 1 : 0;
          this.turn(a, Math.atan2(-a.x, -a.z), dt, 6);
          if (a.shots <= 0) a.holding = false;
          else if (a.coolT <= 0) { a.aimT = 1.2 + R() * 0.8; this.emit('enemyAim', { actor: a }); }
          break;
        }
        if (this.moveToward(a, p[0], p[1], a.speed * slow, dt)) {
          a.i++;
          if (a.i >= L.length) { this.breach(a); break; }
          if (p[3] && !a.runner && R() < 0.8) { a.holding = true; a.shots = 1 + (R() * 2 | 0); a.coolT = 0.6 + R(); }
        }
        break;
      }
      default:
    }
    a.crouch += (crouch - a.crouch) * Math.min(1, 7 * dt);
    if (!this.alarm && !this.m.endless && (a.state === 'idle' || a.state === 'walk') && a.kind !== 'civ') this.lookForBodies(a);
  }

  escaped(a) {
    if (a.kind === 'officer') this.fail('The paymaster got away.');
    a.state = 'idle';
  }
  breach(a) {
    a.alive = false; a.state = 'gone';
    const dmg = Math.round((a.kind === 'heavy' ? 30 : 20) * (1 - 0.18 * this.up.armor) * (1 + 0.04 * this.wave));
    this.player.hp -= dmg; this.player.lastHit = this.t; this.stats.damage += dmg; this.streak = 0;
    this.emit('breach', { actor: a, dmg });
    if (this.player.hp <= 0) { this.player.hp = 0; this.fail('The ridge has fallen.'); }
  }

  /* ---- Last Stand ---- */
  startWave() {
    const R = this.R, w = ++this.wave;
    const n = Math.min(44, 2 + Math.round(w * 2 + w * w * 0.12));
    this.waveQueue = [];
    let t = 1.6;
    for (let i = 0; i < n; i++) {
      const lane = LANES[(R() * LANES.length) | 0];
      let kind = 'guard';
      if (w >= 3 && R() < Math.min(0.45, 0.06 * (w - 1))) kind = 'heavy';
      const runner = kind === 'guard' && w >= 2 && R() < Math.min(0.5, 0.18 + w * 0.02);
      this.waveQueue.push({ at: t, kind, lane, runner });
      t += (R() * 1.6 + 0.9) * Math.max(0.2, 1 - w * 0.065);
    }
    const spots = [[44, 10, -164.8], [26, 7.2, -130.2], [-50, 11, -167.8], [22, 7, -193]];
    if (w >= 4) for (let k = 0; k < Math.min(3, Math.floor(w / 4)); k++) { const s = spots[(w + k) % spots.length]; this.waveQueue.push({ at: 5 + k * 9, kind: 'sniper', spot: s }); }
    this.waveQueue.sort((a, b) => a.at - b.at);
    this.waveT = 0;
    this.mag = this.magSize(); this.reloadT = 0; this.boltT = 0;
    this.emit('wave', { n: w, count: this.waveQueue.length });
  }
  updateWave(dt) {
    this.waveT += dt;
    while (this.waveQueue.length && this.waveQueue[0].at <= this.waveT) {
      const q = this.waveQueue.shift();
      if (q.kind === 'sniper') { this.spawn({ kind: 'sniper', x: q.spot[0], y: q.spot[1], z: q.spot[2], delay: 2.5 }); continue; }
      const L = q.lane.map((p, i) => (i && !p[3] && i < q.lane.length - 1 ? [p[0] + (this.R() - 0.5) * 2.2, p[1] + (this.R() - 0.5) * 2.2] : p));
      const a = this.spawn({ kind: q.kind, x: L[0][0], z: L[0][1], lane: L, runner: q.runner });
      a.state = 'rush'; a.i = 1; a.holding = false; a.shots = 0;
      a.speed = (q.kind === 'heavy' ? 1.9 : q.runner ? 4.6 : 2.7) * Math.min(1.8, 1 + this.wave * 0.045);
      a.yaw = Math.atan2(L[1][0] - a.x, L[1][1] - a.z);
    }
    if (!this.waveQueue.length && !this.hostiles().length && !this.bullets.length && this.state === 'play') {
      this.awaitPerk = true;
      this.score += 250 * this.wave;
      this.player.hp = Math.min(100, this.player.hp + 12);
      const pool = PERKS.filter((p) => (this.perks[p.id] || 0) < p.max);
      const pick = [];
      while (pick.length < 3 && pool.length) pick.push(pool.splice((this.R() * pool.length) | 0, 1)[0]);
      this.emit('waveClear', { n: this.wave, perks: pick, bonus: 250 * this.wave });
    }
  }
  takePerk(id) {
    if (!this.awaitPerk) return;
    if (id === 'heal') this.player.hp = 100; else this.perks[id] = (this.perks[id] || 0) + 1;
    this.awaitPerk = false;
    this.actors = this.actors.filter((a) => a.alive);
    this.emit('cleared');
    this.startWave();
  }

  fail(reason) {
    if (this.state !== 'play') return;
    this.state = 'fail'; this.stats.time = this.t;
    this.emit('fail', { reason });
  }
  win() {
    this.state = 'win';
    const st = this.stats;
    st.time = this.t;
    const bonus = [];
    const acc = st.shots ? Math.min(1, st.hits / st.shots) : 0;
    bonus.push(['Accuracy', Math.round(acc * acc * 600)]);
    if (!st.alarm) bonus.push(['Ghost: no alarm', 600]);
    if (!st.damage) bonus.push(['Untouched', 200]);
    bonus.push(['Speed', Math.max(0, Math.round((120 - st.time) * 5))]);
    for (const [, v] of bonus) this.score += v;
    const stars = this.m.stars.map(([text, test]) => ({ text, ok: !!test(st) }));
    this.emit('win', { bonus, stars, score: this.score });
  }

  update(dt) {
    if (this.state !== 'play') { this.updateBullets(dt); return; }
    if (this.awaitPerk) return;
    this.t += dt;
    this.heat = Math.max(0, this.heat - dt * 0.16);
    if (this.boltT > 0) this.boltT -= dt;
    if (this.reloadT > 0) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) {
        const need = this.magSize() - this.mag, got = Math.min(need, this.reserve);
        this.mag += got; this.reserve -= got;
      }
    }
    const P = this.player;
    const calm = this.t - P.lastHit;
    if (P.hp < 100 && !this.m.endless && calm > 3) P.hp = Math.min(100, P.hp + dt * (P.duck ? 9 : 3));
    for (const a of this.actors) if (a.alive && this.state === 'play') this.updateActor(a, dt);
    for (const br of this.barrels) if (br.alive && br.fuse !== undefined) { br.fuse -= dt; if (br.fuse <= 0) this.explodeBarrel(br, br.by); }
    this.updateBullets(dt);
    if (this.state !== 'play') return;
    if (this.m.endless) { this.updateWave(dt); return; }
    const targets = this.m.target ? this.actors.filter((a) => a.alive && a.kind === 'officer') : this.m.hostages ? this.actors.filter((a) => a.alive && a.captor) : this.hostiles();
    const done = this.m.hostages ? !this.hostiles().length : !targets.length;
    if (done && !this.bullets.length && !this.barrels.some((b) => b.alive && b.fuse !== undefined)) { this.winT += dt; if (this.winT > 1.4) this.win(); }
    else if (this.mag <= 0 && this.reserve <= 0 && !this.bullets.length && !done && !this.barrels.some((b) => b.alive && b.fuse !== undefined)) { this.winT += dt; if (this.winT > 2) this.fail('Out of ammunition.'); }
  }
}
