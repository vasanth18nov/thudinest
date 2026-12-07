/* One Breath: the people. Mixamo characters posed every frame (stand, walk, run, crouch, aim, kneel) and thrown
   as ragdolls when hit. The posed bones are handed back to the simulation, so rounds hit what you see. */
import * as THREE from '../vendor/three.js';

const V3 = THREE.Vector3, Q = THREE.Quaternion;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

const STRIP = /^mixamorig\d*[:_]?/;
const bonesOf = (root) => { const m = {}; root.traverse((o) => { if (o.isBone) { const n = o.name.replace(STRIP, ''); if (!m[n]) m[n] = o; } }); return m; };
const ORDER = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];

const _qw = new Q(), _qa = new Q(), _qb = new Q(), _q1 = new Q(), _q2 = new Q(), _q3 = new Q();
const _A = new V3(), _B = new V3(), _C = new V3(), _D = new V3(), _E = new V3(), _P = new V3(), _T = new V3();
const UP = new V3(0, 1, 0);
function setWorldQuat(obj, qW) { obj.parent.getWorldQuaternion(_qw); obj.quaternion.copy(_qw.invert()).multiply(qW); }
function turnWorld(bone, axis, ang) { setWorldQuat(bone, bone.getWorldQuaternion(_qb).premultiply(_qa.setFromAxisAngle(axis, ang))); bone.updateMatrixWorld(true); }

/* two-bone IK: the end of the limb on the target, the middle joint toward the pole */
function twoBone(a, b, c, target, pole) {
  a.updateMatrixWorld(true);
  a.getWorldPosition(_A); b.getWorldPosition(_B); c.getWorldPosition(_C);
  const l1 = _A.distanceTo(_B), l2 = _B.distanceTo(_C);
  _D.subVectors(target, _A); let d = _D.length(); if (d < 1e-5) return;
  _D.multiplyScalar(1 / d); d = clamp(d, Math.abs(l1 - l2) + 1e-4, l1 + l2 - 1e-4);
  _E.subVectors(pole, _A); _E.addScaledVector(_D, -_E.dot(_D));
  if (_E.lengthSq() < 1e-10) _E.set(0, 0, 1);
  _E.normalize();
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
  _P.copy(_A).addScaledVector(_D, l1 * cosA).addScaledVector(_E, l1 * sinA);
  _qa.setFromUnitVectors(_B.sub(_A).normalize(), _T.copy(_P).sub(_A).normalize());
  setWorldQuat(a, a.getWorldQuaternion(_qb).premultiply(_qa)); a.updateMatrixWorld(true);
  b.getWorldPosition(_B); c.getWorldPosition(_C);
  _qa.setFromUnitVectors(_C.sub(_B).normalize(), _T.copy(target).sub(_B).normalize());
  setWorldQuat(b, b.getWorldQuaternion(_qb).premultiply(_qa)); b.updateMatrixWorld(true);
}

/* once per character: its T-pose, scale and legs */
function calibrate(gltf, height) {
  const root = new THREE.Group(), model = THREE.SkeletonUtils.clone(gltf.scene);
  root.add(model); root.updateMatrixWorld(true);
  const B = bonesOf(model);
  for (const n of ORDER) if (!B[n]) throw new Error(`no ${n} bone`);
  const box = new THREE.Box3().setFromObject(model, true);
  const S = height / (box.max.y - box.min.y);
  model.scale.setScalar(S); model.position.y = -box.min.y * S; root.updateMatrixWorld(true);
  const at = (b) => b.getWorldPosition(new V3());
  const bind = {}; for (const n of ORDER) bind[n] = B[n].getWorldQuaternion(new Q());
  const parent = {}; for (const n of ORDER) parent[n] = B[n].parent.name.replace(STRIP, '');
  const hipsParentQ = B.Hips.parent.getWorldQuaternion(new Q());
  const hipsParentInv = B.Hips.parent.matrixWorld.clone().invert();
  const legLen = at(B.LeftUpLeg).distanceTo(at(B.LeftLeg)) + at(B.LeftLeg).distanceTo(at(B.LeftFoot));
  const hipH = at(B.Hips).y;
  const ankleH = (at(B.LeftFoot).y + at(B.RightFoot).y) / 2;
  // finger curls toward the palm
  const curl = {};
  for (const s of ['Left', 'Right']) {
    const i1 = B[`${s}HandIndex1`], p1 = B[`${s}HandPinky1`] || B[`${s}HandRing1`], H = B[`${s}Hand`];
    const k = B[`${s}HandMiddle1`] || i1;
    if (!i1 || !p1 || !k) continue;
    const a = at(k).sub(at(H)).normalize(), across = at(i1).sub(at(p1)).normalize();
    const palm = s === 'Right' ? new V3().crossVectors(across, a).normalize() : new V3().crossVectors(a, across).normalize();
    for (const f of FINGERS) for (let j = 1; j <= 3; j++) {
      const n = `${s}Hand${f}${j}`, b = B[n], c = B[`${s}Hand${f}${j + 1}`] || (b && b.children.find((x) => x.isBone));
      if (!b || !c) continue;
      const dir = at(c).sub(at(b)).normalize();
      curl[n] = new V3().crossVectors(dir, palm).normalize().applyQuaternion(b.getWorldQuaternion(new Q()).invert());
    }
  }
  return { gltf, S, offY: -box.min.y * S, bind, parent, hipsParentQ, hipsParentInv, legLen, hipH, ankleH, curl, height };
}

let CLIPS = null; const CLIP_BI = {};
function clipQ(c, n, f, out) {
  const nb = CLIPS.bones.length, b = CLIP_BI[n], i = Math.min(c.n - 2, Math.floor(f)), u = f - i;
  _q3.fromArray(c.q, ((i + 1) * nb + b) * 4);
  return out.fromArray(c.q, (i * nb + b) * 4).slerp(_q3, u);
}
const clipHipsY = (c, f) => { const i = Math.min(c.n - 2, Math.floor(f)), u = f - i; return lerp(c.hips[i * 3 + 1], c.hips[i * 3 + 4], u); };
const clipFrame = (c, t) => { const dur = (c.n - 1) / c.fps; return clamp((((t % dur) + dur) % dur) * c.fps, 0, c.n - 1); };

/* who wears what */
const LOOKS = {
  guard: [{ m: 'steve' }, { m: 'steve', tint: 0xb9a888 }, { m: 'adam', tint: 0x59604a, body: true }, { m: 'steve', tint: 0x9aa090 }, { m: 'adam', tint: 0x6b5a46, body: true }],
  heavy: [{ m: 'swat' }], sniper: [{ m: 'swat', tint: 0xc2ae86 }], officer: [{ m: 'josh', tint: 0x77777f, body: true }], civ: [{ m: 'remy' }, { m: 'pete' }],
};

export async function loadPeople(base, onStep) {
  const gl = new THREE.GLTFLoader();
  const names = ['swat', 'steve', 'josh', 'remy', 'pete', 'adam'];
  let done = 0;
  const [moves, ...models] = await Promise.all([
    fetch(`${base}players/moves.json`).then((r) => r.json()),
    ...names.map((n) => gl.loadAsync(`${base}players/${n}.glb`).then((g) => { onStep(++done / names.length); return g; })),
  ]);
  CLIPS = moves; moves.bones.forEach((n, i) => { CLIP_BI[n] = i; });
  const K = {};
  names.forEach((n, i) => { K[n] = calibrate(models[i], n === 'swat' ? 1.86 : 1.8); });
  return K;
}

/* a carbine for the guards: origin at the pistol grip, muzzle toward +z */
function makeCarbine() {
  const metal = new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.45, metalness: 0.8 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a2a16, roughness: 0.6 });
  const parts = { m: [], w: [] };
  const box = (k, w, h, d, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(w * 1.3, h, d); if (rx) g.rotateX(rx); g.translate(x, y, z); parts[k].push(g); };
  box('m', 0.05, 0.085, 0.34, 0, 0.07, 0.06);
  box('w', 0.045, 0.09, 0.24, 0, 0.035, -0.22, -0.16);
  box('m', 0.046, 0.13, 0.03, 0, 0.022, -0.345, -0.1);
  box('w', 0.036, 0.1, 0.045, 0, -0.012, -0.01, -0.3);
  box('m', 0.034, 0.1, 0.07, 0, -0.01, 0.13, 0.25);
  box('m', 0.034, 0.09, 0.065, 0, -0.082, 0.165, 0.55);
  box('w', 0.052, 0.062, 0.2, 0, 0.07, 0.33);
  box('m', 0.022, 0.022, 0.3, 0, 0.08, 0.56);
  box('m', 0.012, 0.06, 0.014, 0, 0.115, 0.66);
  const g = new THREE.Group();
  for (const [k, mat] of [['m', metal], ['w', wood]]) { const m = new THREE.Mesh(THREE.mergeGeometries(parts[k]), mat); m.castShadow = true; g.add(m); }
  g.userData = { fore: 0.32, muzzle: 0.72, bore: 0.08 };
  return g;
}

function makeLongRifle(model) {
  const g = new THREE.Group(), inner = new THREE.Group();
  for (const p of model.parts) { const m = new THREE.Mesh(p.geometry, p.material); m.applyMatrix4(p.matrix); m.castShadow = true; inner.add(m); }
  inner.rotation.y = -Math.PI / 2;
  inner.position.set(0, -0.09, 0.32);
  g.add(inner);
  g.userData = { fore: 0.34, muzzle: 0.97, bore: 0.07 };
  return g;
}

export class People {
  constructor(scene, K, worldAssets, textures) {
    this.scene = scene; this.K = K; this.models = worldAssets.models;
    this.views = new Map();
    this.mats = new Map();
    this.hot = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 7, 7), fog: false });
    this.warm = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 1.6), fog: false });
    this.thermal = false;
    this.glintTex = textures.glint; this.flashTex = textures.flash;
    this.count = {};
  }
  clear() { for (const v of this.views.values()) v.dispose(); this.views.clear(); this.count = {}; }
  add(actor) {
    const list = LOOKS[actor.kind];
    const n = (this.count[actor.kind] = (this.count[actor.kind] || 0) + 1);
    let look = list[(n - 1) % list.length];
    if (actor.model) look = { m: actor.model };
    const v = new ActorView(this, actor, look);
    this.views.set(actor.id, v);
    return v;
  }
  get(id) { return this.views.get(id); }
  remove(id) { const v = this.views.get(id); if (v) { v.dispose(); this.views.delete(id); } }
  material(base, look) {
    if (!look.tint) return base;
    if (look.body && /hair|eye|lash/i.test(base.name)) return base;
    const key = `${base.uuid}:${look.tint}`;
    let m = this.mats.get(key);
    if (!m) { m = base.clone(); m.color.set(look.tint); this.mats.set(key, m); }
    return m;
  }
  setThermal(on) { this.thermal = on; for (const v of this.views.values()) v.setThermal(on); }
  update(dt, game) { for (const v of this.views.values()) v.update(dt, game); }
}

class ActorView {
  constructor(owner, actor, look) {
    this.o = owner; this.a = actor;
    const K = (this.K = owner.K[look.m]);
    this.root = new THREE.Group(); owner.scene.add(this.root);
    this.model = THREE.SkeletonUtils.clone(K.gltf.scene);
    this.model.scale.setScalar(K.S); this.model.position.y = K.offY;
    this.root.add(this.model);
    this.B = bonesOf(this.model);
    this.meshes = [];
    this.model.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
      o.material = Array.isArray(o.material) ? o.material.map((m) => owner.material(m, look)) : owner.material(o.material, look);
      this.meshes.push([o, o.material]);
    });
    this.restLocal = {}; this.model.traverse((o) => { if (o.isBone) this.restLocal[o.uuid] = o.quaternion.clone(); });
    this.curl(actor.kind === 'civ' ? 0.35 : 1.0);
    this.T = {}; this.T2 = {}; for (const n of ORDER) { this.T[n] = new Q(); this.T2[n] = new Q(); }
    this.rifle = null;
    if (actor.kind !== 'civ' && actor.kind !== 'officer') {
      this.rifle = actor.kind === 'sniper' ? makeLongRifle(owner.models.rifle) : makeCarbine();
      owner.scene.add(this.rifle);
    }
    this.phase = Math.random() * 6;
    this.tIdle = Math.random() * 9; this.tRun = 0;
    this.run = 0; this.walk = 0; this.aim = 0; this.kneel = actor.kneel ? 1 : 0;
    this.dead = null;
    this.flashT = 0;
    this.speed = 0;
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: owner.flashTex, color: new THREE.Color(14, 9, 4), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.flash.visible = false; owner.scene.add(this.flash);
    if (actor.kind === 'sniper') {
      this.glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: owner.glintTex, color: new THREE.Color(9, 9, 11), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      this.glint.visible = false; owner.scene.add(this.glint);
    }
    this.hit = { head: new V3(), neck: new V3(), hips: new V3(), feet: new V3() };
    if (owner.thermal) this.setThermal(true);
    this.pose(0.016, null);
  }
  curl(g) {
    const B = this.B, K = this.K;
    for (const s of ['Right', 'Left']) for (const f of FINGERS) for (let j = 1; j <= 3; j++) {
      const n = `${s}Hand${f}${j}`, b = B[n]; if (!b || !K.curl[n]) continue;
      const amt = f === 'Thumb' ? g * 0.45 : g * (j === 1 ? 1.0 : j === 2 ? 1.15 : 0.8);
      b.quaternion.copy(this.restLocal[b.uuid]).multiply(_q1.setFromAxisAngle(K.curl[n], amt));
    }
  }
  dispose() { const s = this.o.scene; s.remove(this.root, this.flash); if (this.rifle) s.remove(this.rifle); if (this.glint) s.remove(this.glint); }
  setThermal(on) {
    const mat = on ? (this.dead ? this.o.warm : this.o.hot) : null;
    for (const [mesh, m] of this.meshes) mesh.material = mat || m;
  }

  // a point given in the body's own frame (r to its right, u up, f forward)
  local(r, u, f, out) {
    const c = Math.cos(this.a.yaw), s = Math.sin(this.a.yaw), x = -r, z = f;
    return out.set(this.root.position.x + x * c + z * s, this.root.position.y + u, this.root.position.z - x * s + z * c);
  }

  clipPose(wRun) {
    const K = this.K, T = this.T, T2 = this.T2, C = CLIPS.clips;
    const parts = [[C.idle, clipFrame(C.idle, this.tIdle), 1 - wRun]];
    if (wRun > 0.001) parts.push([C.run, clipFrame(C.run, this.tRun), wRun]);
    let wsum = 0, hy = 0;
    for (const [c, f, w] of parts) {
      if (w <= 0.001) continue;
      for (const n of ORDER) {
        clipQ(c, n, f, _q2);
        T2[n].copy(_q2).multiply(K.bind[n]);
        if (wsum === 0) T[n].copy(T2[n]); else T[n].slerp(T2[n], w / (wsum + w));
      }
      const y = clipHipsY(c, f) - c.rest;
      hy = wsum === 0 ? y : lerp(hy, y, w / (wsum + w));
      wsum += w;
    }
    return K.hipH + hy * K.legLen;
  }
  applyT(hipY, hipZ = 0) {
    const K = this.K, B = this.B, T = this.T;
    for (const n of ORDER) {
      const pn = K.parent[n], pq = n === 'Hips' ? K.hipsParentQ : T[pn];
      B[n].quaternion.copy(_q1.copy(pq).invert()).multiply(T[n]);
    }
    B.Hips.position.set(0, hipY, hipZ).applyMatrix4(K.hipsParentInv);
  }

  pose(dt, game) {
    const a = this.a, K = this.K, B = this.B;
    const speed = Math.hypot(a.vx, a.vz);
    this.speed = damp(this.speed, speed, 9, dt);
    const running = this.speed > 2.1 ? 1 : 0;
    this.run = damp(this.run, running, 8, dt);
    this.walk = damp(this.walk, speed > 0.1 && !running ? 1 : 0, 8, dt);
    const aiming = a.kind !== 'civ' && (a.aimT > 0 && a.state !== 'lurk' || a.state === 'execute' || a.state === 'aim' || a.state === 'lurk');
    this.aim = damp(this.aim, aiming && this.run < 0.5 ? 1 : 0, 7, dt);
    this.kneel = damp(this.kneel, a.kneel ? 1 : 0, 6, dt);
    this.tIdle += dt; this.tRun += dt * clamp(this.speed / 3.6, 0.7, 1.35);
    this.phase += dt * this.speed * (Math.PI * 2 / 1.45);

    this.root.position.set(a.x, a.y, a.z);
    this.root.rotation.set(0, a.yaw, 0);
    const base = this.clipPose(this.run);
    const crouch = a.crouch * (1 - this.run), kneel = this.kneel, walk = this.walk;
    let hipY = base - crouch * 0.4 - walk * 0.02 + Math.abs(Math.sin(this.phase)) * 0.045 * walk;
    hipY = lerp(hipY, 0.55, kneel);
    this.applyT(hipY);
    this.root.updateMatrixWorld(true);

    // legs
    const planted = 1 - this.run;
    if (planted > 0.5) {
      for (const [side, sgn] of [['Left', -1], ['Right', 1]]) {
        const ph = this.phase + (sgn > 0 ? Math.PI : 0);
        let f = Math.sin(ph) * 0.34 * walk, u = K.ankleH + Math.max(0, Math.cos(ph)) * 0.13 * walk, r = sgn * lerp(0.13, 0.09, walk);
        f += (sgn < 0 ? 0.2 : -0.24) * Math.max(crouch, this.aim * 0.5);
        r += sgn * 0.03 * crouch;
        if (kneel > 0.01) { f = lerp(f, -0.42, kneel); u = lerp(u, 0.09, kneel); r = sgn * 0.13; }
        const target = this.local(r, u, f, new V3());
        const pole = this.local(r + sgn * 0.08, lerp(0.6, -0.2, kneel), 1.2, new V3());
        twoBone(B[`${side}UpLeg`], B[`${side}Leg`], B[`${side}Foot`], target, pole);
        const foot = B[`${side}Foot`];
        // the sole flat on the floor (toes down when kneeling)
        setWorldQuat(foot, _q2.setFromEuler(new THREE.Euler(kneel * 1.1, a.yaw, 0, 'YXZ')).multiply(K.bind[`${side}Foot`]));
        foot.updateMatrixWorld(true);
      }
    }

    // lean into a crouch and into the rifle
    const right = _E.set(-Math.cos(a.yaw), 0, Math.sin(a.yaw)).clone();
    const lean = crouch * 0.32 + this.aim * 0.1 + walk * 0.04 + kneel * 0.1;
    if (lean > 0.01) { turnWorld(B.Spine, right, -lean * 0.6); turnWorld(B.Spine2, right, -lean * 0.5); turnWorld(B.Neck, right, lean * 0.7); }
    // where the rifle points
    if (this.rifle) this.holdRifle(game);
    else if (a.kind === 'civ') {
      // hands behind the head
      this.root.updateMatrixWorld(true);
      const head = B.Head.getWorldPosition(new V3());
      for (const [side, sgn] of [['Left', -1], ['Right', 1]]) {
        const t = this.local(sgn * 0.09, 0, -0.1, new V3()); t.y = head.y + 0.02;
        t.x += head.x - a.x; t.z += head.z - a.z;
        const pole = this.local(sgn * 0.9, head.y - a.y - 0.15, 0.15, new V3());
        twoBone(B[`${side}Arm`], B[`${side}ForeArm`], B[`${side}Hand`], t, pole);
      }
    }
    // keep the hit zones where the body is
    B.Head.getWorldPosition(this.hit.head); this.hit.head.y += 0.085;
    B.Neck.getWorldPosition(this.hit.neck);
    B.Hips.getWorldPosition(this.hit.hips);
    B.LeftFoot.getWorldPosition(this.hit.feet).add(B.RightFoot.getWorldPosition(_C)).multiplyScalar(0.5);
    a.bones = this.hit;
  }

  holdRifle(game) {
    const a = this.a, B = this.B, rifle = this.rifle, u = rifle.userData;
    this.root.updateMatrixWorld(true);
    const sh = B.RightArm.getWorldPosition(new V3());
    const fwd = new V3(Math.sin(a.yaw), 0, Math.cos(a.yaw)), right = new V3(-fwd.z, 0, fwd.x);
    // low ready: across the body, muzzle down and to the left
    const chest = B.Spine2.getWorldPosition(new V3());
    const lowPos = chest.clone().addScaledVector(fwd, 0.2).addScaledVector(right, 0.13); lowPos.y -= 0.2;
    const lowDir = fwd.clone().multiplyScalar(0.55).addScaledVector(right, -0.62); lowDir.y = -0.5; lowDir.normalize();
    if (this.run > 0.3) { lowDir.y = 0.15; lowDir.normalize(); lowPos.y += 0.06; }
    // aimed: at you, or at the hostage
    const target = a.state === 'execute' ? new V3(0, 1.0, -104.6) : new V3(0, 13.4, 0);
    const aimDir = target.sub(sh).normalize();
    if (a.state === 'lurk') { aimDir.set(Math.sin(a.yaw), aimDir.y, Math.cos(a.yaw)).normalize(); }
    const aimPos = sh.clone().addScaledVector(aimDir, 0.27).addScaledVector(right, -0.07); aimPos.y -= 0.045;
    const pos = lowPos.lerp(aimPos, this.aim), dir = lowDir.lerp(aimDir, this.aim).normalize();
    const side = new V3().crossVectors(UP, dir).normalize(), up = new V3().crossVectors(dir, side);
    rifle.position.copy(pos);
    rifle.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, dir));
    // hands to the rifle
    const grip = pos.clone().addScaledVector(up, -0.015).addScaledVector(dir, -0.035).addScaledVector(right, 0.02);
    const poleR = this.local(0.8, 0.55, -0.25, new V3());
    twoBone(B.RightArm, B.RightForeArm, B.RightHand, grip, poleR);
    const fore = pos.clone().addScaledVector(dir, u.fore - 0.05).addScaledVector(up, u.bore - 0.075).addScaledVector(right, -0.025);
    const poleL = this.local(-0.55, 0.4, 0.15, new V3());
    twoBone(B.LeftArm, B.LeftForeArm, B.LeftHand, fore, poleL);
    // cheek to the stock
    if (this.aim > 0.4) { turnWorld(B.Neck, dir, -0.18 * this.aim); turnWorld(B.Neck, right, -0.08 * this.aim); }
    this.muzzle = (this.muzzle || new V3()).copy(pos).addScaledVector(dir, u.muzzle).addScaledVector(up, u.bore);
    this.scopeAt = (this.scopeAt || new V3()).copy(pos).addScaledVector(dir, 0.32).addScaledVector(up, 0.13);
  }

  fire() { this.flashT = 0.07; }

  /* ---- ragdoll ---- */
  die(dir, point, zone, blast, game) {
    const B = this.B;
    this.root.updateMatrixWorld(true);
    const names = ['Hips', 'Spine2', 'Head', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot'];
    const RAD = { Hips: 0.13, Spine2: 0.14, Head: 0.12, LeftArm: 0.08, RightArm: 0.08, LeftUpLeg: 0.1, RightUpLeg: 0.1, LeftLeg: 0.07, RightLeg: 0.07 };
    const P = {};
    const a = this.a;
    for (const n of names) {
      const p = B[n].getWorldPosition(new V3());
      if (n === 'Head') p.y += 0.07;
      P[n] = { p, q: p.clone(), r: RAD[n] || 0.05 };
    }
    // momentum: what they were doing, the round, the blast
    const d = new V3(dir.x, dir.y, dir.z).normalize(), pt = point ? new V3(point.x, point.y, point.z) : P.Spine2.p;
    for (const n of names) {
      const s = P[n];
      const v = new V3(a.vx, 0, a.vz);
      const near = Math.exp(-s.p.distanceTo(pt) * 2.6);
      v.addScaledVector(d, 0.5 + (blast ? 0 : near * (zone === 'head' ? 4.2 : 3.4)));
      if (blast) {
        const out = s.p.clone().sub(new V3(a.x - d.x * 1.2, a.y, a.z - d.z * 1.2)).normalize();
        v.addScaledVector(out, 7 * blast); v.y += 4.5 * blast + Math.random() * 1.5;
      }
      v.x += (Math.random() - 0.5) * 0.5; v.z += (Math.random() - 0.5) * 0.5;
      s.q.copy(s.p).addScaledVector(v, -1 / 60);
    }
    const links = [];
    const link = (x, y, k = 1, minOnly = false) => links.push([P[x], P[y], P[x].p.distanceTo(P[y].p) * k, minOnly]);
    link('Hips', 'Spine2'); link('Spine2', 'Head'); link('Spine2', 'LeftArm'); link('Spine2', 'RightArm'); link('LeftArm', 'RightArm');
    link('Hips', 'LeftArm'); link('Hips', 'RightArm'); link('Head', 'LeftArm'); link('Head', 'RightArm');
    link('LeftArm', 'LeftForeArm'); link('LeftForeArm', 'LeftHand'); link('RightArm', 'RightForeArm'); link('RightForeArm', 'RightHand');
    link('Hips', 'LeftUpLeg'); link('Hips', 'RightUpLeg'); link('LeftUpLeg', 'RightUpLeg'); link('Spine2', 'LeftUpLeg'); link('Spine2', 'RightUpLeg');
    link('LeftUpLeg', 'LeftLeg'); link('LeftLeg', 'LeftFoot'); link('RightUpLeg', 'RightLeg'); link('RightLeg', 'RightFoot');
    // joints don't fold flat, legs don't pass through each other
    link('LeftUpLeg', 'LeftFoot', 0.55, true); link('RightUpLeg', 'RightFoot', 0.55, true);
    link('LeftArm', 'LeftHand', 0.45, true); link('RightArm', 'RightHand', 0.45, true);
    link('LeftLeg', 'RightLeg', 0.8, true); link('LeftFoot', 'RightFoot', 0.8, true); link('Head', 'Hips', 0.85, true);
    // remember how each bone sat on the particles
    const rec = {};
    const basis = (o, upTo, l, r) => {
      const y = P[upTo].p.clone().sub(P[o].p).normalize();
      const x = P[r].p.clone().sub(P[l].p); x.addScaledVector(y, -x.dot(y)).normalize();
      return new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new V3().crossVectors(x, y)));
    };
    rec.Hips = { q0: basis('Hips', 'Spine2', 'LeftUpLeg', 'RightUpLeg').invert(), w: B.Hips.getWorldQuaternion(new Q()), off: B.Hips.getWorldPosition(new V3()).sub(P.Hips.p) };
    rec.Spine2 = { q0: basis('Spine2', 'Head', 'LeftArm', 'RightArm').invert(), w: B.Spine2.getWorldQuaternion(new Q()) };
    const seg = (bone, to) => { rec[bone] = { to, d0: P[to].p.clone().sub(P[bone].p).normalize(), w: B[bone].getWorldQuaternion(new Q()) }; };
    seg('LeftArm', 'LeftForeArm'); seg('LeftForeArm', 'LeftHand'); seg('RightArm', 'RightForeArm'); seg('RightForeArm', 'RightHand');
    seg('LeftUpLeg', 'LeftLeg'); seg('LeftLeg', 'LeftFoot'); seg('RightUpLeg', 'RightLeg'); seg('RightLeg', 'RightFoot');
    this.dead = { P, links, rec, basis, t: 0, acc: 0, landed: false, floorAt: a.y };
    if (this.glint) this.glint.visible = false;
    this.flash.visible = false;
    if (this.o.thermal) this.setThermal(true);
    if (this.rifle) this.drop = { v: new V3(a.vx + d.x * 1.5, 1.5, a.vz + d.z * 1.5), spin: new V3(Math.random() * 6 - 3, Math.random() * 6 - 3, Math.random() * 6 - 3), done: false };
    this.C = game.C;
  }

  floorUnder(p) {
    let f = 0;
    for (const c of this.C) if (p.x > c.x0 && p.x < c.x1 && p.z > c.z0 && p.z < c.z1 && c.y1 <= p.y + 0.35 && c.y1 > f && c.y1 - c.y0 < 8) f = c.y1;
    return f;
  }

  ragdoll(dt) {
    const D = this.dead;
    D.t += dt;
    if (D.t > 5 || dt <= 0) return;
    D.acc = Math.min(D.acc + dt, 0.1);
    const h = 1 / 60;
    let moved = false;
    while (D.acc >= h) {
      D.acc -= h; moved = true;
      for (const n in D.P) {
        const s = D.P[n];
        const vx = (s.p.x - s.q.x) * 0.995, vy = (s.p.y - s.q.y) * 0.995, vz = (s.p.z - s.q.z) * 0.995;
        s.q.copy(s.p);
        s.p.x += vx; s.p.y += vy - 9.81 * h * h; s.p.z += vz;
        s.floor = this.floorUnder(s.q);
      }
      for (let it = 0; it < 7; it++) {
        for (const [x, y, len, minOnly] of D.links) {
          _D.subVectors(y.p, x.p);
          const d = _D.length() || 1e-4;
          if (minOnly && d >= len) continue;
          _D.multiplyScalar((d - len) / d * 0.5);
          x.p.add(_D); y.p.sub(_D);
        }
        for (const n in D.P) {
          const s = D.P[n];
          if (s.p.y < s.floor + s.r) {
            if (!D.landed && s.q.y - s.p.y > 0.03 && (n === 'Spine2' || n === 'Hips')) { D.landed = true; this.thud?.(s.p); }
            s.p.y = s.floor + s.r;
            s.q.x = lerp(s.q.x, s.p.x, 0.22); s.q.z = lerp(s.q.z, s.p.z, 0.22);
          }
        }
      }
    }
    if (moved) this.fit();
  }

  fit() {
    const D = this.dead, B = this.B, P = D.P, R = D.rec;
    const root = this.root;
    root.updateMatrixWorld(true);
    const set = (bone, q) => { setWorldQuat(B[bone], q); B[bone].updateMatrixWorld(true); };
    const now = D.basis('Hips', 'Spine2', 'LeftUpLeg', 'RightUpLeg');
    const hipPos = P.Hips.p.clone().add(_T.copy(R.Hips.off).applyQuaternion(_q2.copy(now).multiply(R.Hips.q0)));
    B.Hips.position.copy(B.Hips.parent.worldToLocal(hipPos));
    set('Hips', _q2.copy(now).multiply(R.Hips.q0).multiply(R.Hips.w));
    set('Spine2', _q2.copy(D.basis('Spine2', 'Head', 'LeftArm', 'RightArm')).multiply(R.Spine2.q0).multiply(R.Spine2.w));
    for (const bone of ['LeftArm', 'LeftForeArm', 'RightArm', 'RightForeArm', 'LeftUpLeg', 'LeftLeg', 'RightUpLeg', 'RightLeg']) {
      const r = R[bone];
      _C.subVectors(P[r.to].p, P[bone].p).normalize();
      set(bone, _q2.setFromUnitVectors(r.d0, _C).multiply(r.w));
    }
  }

  update(dt, game) {
    const a = this.a;
    if (this.dead) {
      this.ragdoll(dt);
      const d = this.drop;
      if (d && !d.done && this.rifle) {
        d.v.y -= 9.81 * dt;
        this.rifle.position.addScaledVector(d.v, dt);
        this.rifle.rotateX(d.spin.x * dt); this.rifle.rotateY(d.spin.y * dt); this.rifle.rotateZ(d.spin.z * dt);
        const floor = this.floorUnder(this.rifle.position);
        if (this.rifle.position.y < floor + 0.05) { this.rifle.position.y = floor + 0.04; d.done = true; this.rifle.rotation.set(0, this.rifle.rotation.y, Math.PI / 2); }
      }
      return;
    }
    if (!a.alive) return;
    this.pose(dt, game);
    this.flashT -= dt;
    this.flash.visible = this.flashT > 0;
    if (this.flash.visible && this.muzzle) { this.flash.position.copy(this.muzzle); this.flash.scale.setScalar(0.9 + Math.random() * 0.7); this.flash.material.rotation = Math.random() * 6; }
    if (this.glint) {
      const on = a.state === 'aim' || (a.state === 'lurk' && Math.sin(a.phase * 1.7) > 0.93);
      this.glint.visible = on && !!this.scopeAt;
      if (this.glint.visible) {
        // a touch toward you, so the flash isn't buried in his own hands
        this.glint.position.copy(this.scopeAt).addScaledVector(_C.set(-this.scopeAt.x, 13.6 - this.scopeAt.y, -this.scopeAt.z).normalize(), 0.5);
        const dist = this.scopeAt.length();
        const grow = a.state === 'aim' ? 0.45 + Math.min(1, a.aimT / 3.2) * 0.9 : 0.4;
        const flick = 0.75 + 0.25 * Math.sin(a.phase * (a.aimT > 2.4 ? 38 : 13));
        this.glint.scale.setScalar(dist * 0.024 * grow * flick * Math.max(0.34, this.o.fovScale || 1));
        this.glint.material.rotation = a.phase * 0.6;
      }
    }
  }
}
