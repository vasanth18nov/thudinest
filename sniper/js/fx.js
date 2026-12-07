/* One Breath: smoke, dust, sparks, fire, tracers, bullet holes, debris. */
import * as THREE from '../vendor/three.js';

const V3 = THREE.Vector3;
const rand = (a, b) => a + Math.random() * (b - a);

function tex(draw, size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export function fxTextures() {
  const puff = tex((g, s) => {
    for (let i = 0; i < 60; i++) {
      const x = s / 2 + (Math.random() - 0.5) * s * 0.5, y = s / 2 + (Math.random() - 0.5) * s * 0.5, r = s * (0.08 + Math.random() * 0.16);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
    }
  });
  const dot = tex((g, s) => {
    const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  }, 64);
  const glint = tex((g, s) => {
    const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s * 0.34);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    for (const [w, h] of [[s, s * 0.07], [s * 0.06, s * 0.75]]) {
      const l = g.createLinearGradient(s / 2 - w / 2, s / 2 - h / 2, s / 2 + (w > h ? w / 2 : -w / 2), s / 2 + (w > h ? -h / 2 : h / 2));
      l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.5, 'rgba(255,255,255,0.95)'); l.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = l; g.fillRect(s / 2 - w / 2, s / 2 - h / 2, w, h);
    }
  }, 256);
  const flash = tex((g, s) => {
    g.translate(s / 2, s / 2);
    for (let i = 0; i < 9; i++) {
      g.rotate(Math.PI * 2 / 9 + 0.2);
      const len = s * (0.25 + Math.random() * 0.24);
      const gr = g.createLinearGradient(0, 0, len, 0);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,180,90,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, -s * 0.06); g.lineTo(len, 0); g.lineTo(0, s * 0.06); g.fill();
    }
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, s * 0.18);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = gr; g.fillRect(-s / 2, -s / 2, s, s);
  }, 128);
  const hole = tex((g, s) => {
    const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    gr.addColorStop(0, 'rgba(0,0,0,0.95)'); gr.addColorStop(0.22, 'rgba(10,8,6,0.9)'); gr.addColorStop(0.4, 'rgba(120,105,90,0.55)'); gr.addColorStop(1, 'rgba(60,50,40,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(20,16,12,0.6)'; g.lineWidth = 1;
    for (let i = 0; i < 9; i++) { const a = Math.random() * 6.3; g.beginPath(); g.moveTo(s / 2, s / 2); g.lineTo(s / 2 + Math.cos(a) * s * rand(0.2, 0.45), s / 2 + Math.sin(a) * s * rand(0.2, 0.45)); g.stroke(); }
  }, 64);
  const scorch = tex((g, s) => {
    for (let i = 0; i < 90; i++) {
      const a = Math.random() * 6.3, d = Math.random() * s * 0.32, r = s * rand(0.05, 0.17);
      const x = s / 2 + Math.cos(a) * d, y = s / 2 + Math.sin(a) * d;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(8,6,4,0.3)'); gr.addColorStop(1, 'rgba(8,6,4,0)');
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
    }
  }, 256);
  return { puff, dot, glint, flash, hole, scorch };
}

/* a pool of camera-facing particles drawn in one call */
class Pool {
  constructor(scene, map, max, additive) {
    this.max = max; this.list = [];
    const g = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(1, 1);
    g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv);
    this.iPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.iCol = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.iSR = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', this.iPos); g.setAttribute('iCol', this.iCol); g.setAttribute('iSR', this.iSR);
    g.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: map }, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 }, light: { value: new THREE.Color(1, 1, 1) } },
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute vec3 iPos; attribute vec4 iCol; attribute vec2 iSR; varying vec2 vUv; varying vec4 vC; varying float vD;
        void main(){ vUv = uv; vC = iCol; vec4 mv = viewMatrix * vec4(iPos,1.0);
          float c = cos(iSR.y), s = sin(iSR.y); mv.xy += mat2(c,s,-s,c) * position.xy * iSR.x; vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 fogColor, light; uniform float fogDensity; varying vec2 vUv; varying vec4 vC; varying float vD;
        void main(){ vec4 t = texture2D(map, vUv); float a = t.a * vC.a; if (a < 0.003) discard;
          vec3 col = vC.rgb * t.rgb ${additive ? '' : '* light'};
          float f = 1.0 - exp(-fogDensity*fogDensity*vD*vD);
          ${additive ? 'col *= 1.0 - f;' : 'col = mix(col, fogColor, f);'}
          gl_FragColor = vec4(col, a); }`,
    });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = additive ? 4 : 3;
    scene.add(this.mesh);
  }
  spawn(p) {
    if (this.list.length >= this.max) this.list.shift();
    this.list.push({ t: 0, drag: 1.5, g: 0, grow: 0, rot: Math.random() * 6.3, spin: 0, a: 1, fadeIn: 0.02, ...p });
  }
  update(dt) {
    let n = 0;
    const P = this.iPos.array, C = this.iCol.array, S = this.iSR.array;
    this.list = this.list.filter((p) => (p.t += dt) < p.life);
    for (const p of this.list) {
      const k = Math.exp(-p.drag * dt);
      p.vx *= k; p.vy = p.vy * k - p.g * dt; p.vz *= k;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.floor !== undefined && p.y < p.floor) { p.y = p.floor; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; }
      p.rot += p.spin * dt;
      const u = p.t / p.life;
      P[n * 3] = p.x; P[n * 3 + 1] = p.y; P[n * 3 + 2] = p.z;
      C[n * 4] = p.r; C[n * 4 + 1] = p.gr; C[n * 4 + 2] = p.b;
      C[n * 4 + 3] = p.a * Math.min(1, p.t / p.fadeIn) * (1 - u * u);
      S[n * 2] = p.size + p.grow * Math.sqrt(u); S[n * 2 + 1] = p.rot;
      n++;
    }
    this.mesh.geometry.instanceCount = n;
    this.iPos.needsUpdate = this.iCol.needsUpdate = this.iSR.needsUpdate = true;
  }
  clear() { this.list.length = 0; this.mesh.geometry.instanceCount = 0; }
}

const MATCOL = { dirt: [0.5, 0.38, 0.24], sand: [0.55, 0.45, 0.28], concrete: [0.55, 0.52, 0.47], metal: [0.22, 0.2, 0.18], wood: [0.33, 0.21, 0.1], cloth: [0.35, 0.33, 0.22] };

export class FX {
  constructor(scene, T) {
    this.scene = scene; this.T = T;
    this.smoke = new Pool(scene, T.puff, 900, false);
    this.glow = new Pool(scene, T.dot, 700, true);
    this.fire = new Pool(scene, T.puff, 260, true);
    // bullet holes
    this.holes = []; this.holeI = 0;
    const holeMat = new THREE.MeshBasicMaterial({ map: T.hole, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    const hg = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(hg, holeMat); m.visible = false; scene.add(m); this.holes.push(m); }
    this.scorches = []; this.scorchI = 0;
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ map: T.scorch, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
      m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); this.scorches.push(m);
    }
    // enemy tracers
    this.tracers = [];
    const tg = new THREE.CylinderGeometry(0.018, 0.018, 1, 5, 1, true);
    tg.rotateX(Math.PI / 2);
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: new THREE.Color(12, 6, 1.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      m.visible = false; scene.add(m); this.tracers.push({ m, t: 1, life: 0 });
    }
    // debris
    this.debris = [];
    const dg = new THREE.DodecahedronGeometry(0.09, 0), dm = new THREE.MeshStandardMaterial({ color: 0x2c241c, roughness: 0.9 });
    for (let i = 0; i < 60; i++) { const m = new THREE.Mesh(dg, dm); m.visible = false; m.castShadow = true; scene.add(m); this.debris.push({ m, v: new V3(), t: 9 }); }
    this.debrisI = 0;
    this.lights = [0].map(() => { const l = new THREE.PointLight(0xff9a3a, 0, 40, 1.5); l.position.y = -50; scene.add(l); return { l, t: 9 }; });
    this.lightI = 0;
    this.fires = [];
    this.ambient = 0;
  }
  setAtmosphere(fogColor, density, light) {
    for (const p of [this.smoke, this.glow, this.fire]) {
      const u = p.mesh.material.uniforms;
      u.fogColor.value.copy(fogColor); u.fogDensity.value = density; u.light.value.copy(light);
    }
  }
  clear() {
    this.smoke.clear(); this.glow.clear(); this.fire.clear();
    for (const m of this.holes) m.visible = false;
    for (const m of this.scorches) m.visible = false;
    for (const t of this.tracers) { t.m.visible = false; t.t = 1; t.life = 0; }
    for (const d of this.debris) { d.m.visible = false; d.t = 9; }
    for (const l of this.lights) { l.l.intensity = 0; l.t = 9; }
    this.fires.length = 0;
  }

  puff(at, n, col, o = {}) {
    for (let i = 0; i < n; i++) {
      this.smoke.spawn({
        x: at.x, y: at.y, z: at.z,
        vx: (o.dx || 0) + rand(-1, 1) * (o.spread ?? 0.8), vy: (o.dy || 0) + rand(-0.3, 1) * (o.spread ?? 0.8), vz: (o.dz || 0) + rand(-1, 1) * (o.spread ?? 0.8),
        r: col[0] * rand(0.85, 1.15), gr: col[1] * rand(0.85, 1.15), b: col[2] * rand(0.85, 1.15),
        size: o.size ?? 0.25, grow: o.grow ?? 1.2, life: (o.life ?? 1.4) * rand(0.6, 1.3), a: o.a ?? 0.8, drag: o.drag ?? 2.2, g: o.g ?? -0.1, spin: rand(-0.7, 0.7), fadeIn: o.fadeIn ?? 0.03,
      });
    }
  }
  sparks(at, n, o = {}) {
    for (let i = 0; i < n; i++) {
      const v = o.speed ?? 6;
      this.glow.spawn({
        x: at.x, y: at.y, z: at.z, vx: (o.dx || 0) + rand(-v, v), vy: (o.dy || 0) + rand(-v * 0.3, v), vz: (o.dz || 0) + rand(-v, v),
        r: 9, gr: 4.5 * rand(0.5, 1.2), b: 1.2, size: rand(0.03, 0.08), life: rand(0.15, 0.6), g: 9, drag: 1, floor: 0.02,
      });
    }
  }
  impact(point, normal, mat) {
    const col = MATCOL[mat] || MATCOL.dirt;
    const n = new V3(normal.x, normal.y, normal.z);
    this.puff(point, mat === 'metal' ? 4 : 14, col, { dx: n.x * 1.8, dy: n.y * 2.6, dz: n.z * 1.8, size: 0.16, grow: mat === 'dirt' || mat === 'sand' ? 1.6 : 0.9 });
    this.puff(point, 5, col, { dx: n.x * 4, dy: n.y * 5, dz: n.z * 4, size: 0.06, grow: 0.2, g: 8, life: 0.8, drag: 0.5, a: 1, spread: 1.6 });
    if (mat === 'metal') { this.sparks(point, 18, { dx: n.x * 3, dy: n.y * 3, dz: n.z * 3 }); this.flashAt(point, 0.5); }
    if (mat !== 'dirt' && mat !== 'cloth') {
      const h = this.holes[this.holeI++ % this.holes.length];
      h.position.set(point.x + n.x * 0.012, point.y + n.y * 0.012, point.z + n.z * 0.012);
      h.lookAt(point.x + n.x, point.y + n.y, point.z + n.z);
      h.scale.setScalar(mat === 'metal' ? 0.13 : 0.24);
      h.visible = true;
    }
  }
  blood(point, dir, head) {
    this.puff(point, head ? 11 : 7, [0.16, 0.006, 0.004], { dx: dir.x * 2.6, dy: 0.4, dz: dir.z * 2.6, size: 0.1, grow: head ? 0.55 : 0.4, life: 0.55, a: 0.85, g: 3, spread: 0.8 });
  }
  flashAt(at, s) { this.glow.spawn({ x: at.x, y: at.y, z: at.z, vx: 0, vy: 0, vz: 0, r: 8, gr: 5, b: 2, size: s, life: 0.09, drag: 0 }); }
  muzzle(at, dir) {
    this.flashAt(at, 1.1);
    this.puff(at, 3, [0.6, 0.57, 0.52], { dx: dir.x * 2, dy: dir.y * 2, dz: dir.z * 2, size: 0.15, grow: 0.9, a: 0.3, life: 1.1 });
  }
  tracer(from, to) {
    const t = this.tracers.find((x) => x.t >= x.life) || this.tracers[0];
    t.from = from.clone(); t.to = to.clone(); t.t = 0; t.life = from.distanceTo(to) / 430; t.m.visible = true;
    t.m.lookAt(0, 0, 0);
  }
  light(at, intensity) {
    const l = this.lights[this.lightI++ % this.lights.length];
    l.l.position.set(at.x, at.y + 1, at.z); l.peak = intensity; l.l.intensity = intensity; l.t = 0;
  }
  explosion(p) {
    this.light(p, 900);
    this.flashAt(p, 9);
    for (let i = 0; i < 46; i++) {
      this.fire.spawn({
        x: p.x + rand(-0.5, 0.5), y: p.y + rand(-0.3, 0.6), z: p.z + rand(-0.5, 0.5), vx: rand(-5, 5), vy: rand(-1, 8), vz: rand(-5, 5),
        r: 7, gr: rand(1.6, 3.4), b: 0.35, size: rand(0.8, 1.6), grow: rand(1, 2.6), life: rand(0.25, 0.85), a: 0.85, drag: 3.2, g: -2, spin: rand(-2, 2),
      });
    }
    this.puff(p, 46, [0.07, 0.062, 0.055], { spread: 3.4, dy: 2.2, size: 1.1, grow: 3.6, life: 4.2, drag: 1.4, g: -0.7, a: 0.85, fadeIn: 0.25 });
    this.puff({ x: p.x, y: 0.15, z: p.z }, 30, MATCOL.dirt, { spread: 8, dy: -0.4, size: 0.9, grow: 2.4, life: 1.8, drag: 3, a: 0.65 });
    this.sparks(p, 90, { speed: 13 });
    for (let i = 0; i < 22; i++) {
      const d = this.debris[this.debrisI++ % this.debris.length];
      d.m.position.set(p.x, p.y, p.z); d.v.set(rand(-8, 8), rand(3, 13), rand(-8, 8)); d.t = 0; d.m.visible = true; d.m.scale.setScalar(rand(0.5, 2));
    }
    if (p.y < 2) {
      const s = this.scorches[this.scorchI++ % this.scorches.length];
      s.position.set(p.x, 0.03, p.z); s.scale.setScalar(rand(6, 8)); s.rotation.z = rand(0, 6); s.visible = true;
    }
    this.fires.push({ x: p.x, y: Math.max(0.1, p.y - 0.5), z: p.z, t: 0, acc: 0 });
  }
  addFire(f) { this.fires.push({ ...f, t: 0, acc: 0, forever: true, small: true }); }

  update(dt, wind, cam) {
    for (const f of this.fires) {
      f.t += dt; f.acc += dt;
      if (!f.forever && f.t > 9) continue;
      const k = f.forever ? 1 : 1 - f.t / 9;
      while (f.acc > 0.06) {
        f.acc -= 0.06;
        const s = f.small ? 0.4 : 1;
        this.fire.spawn({ x: f.x + rand(-0.4, 0.4) * s, y: f.y + 0.1, z: f.z + rand(-0.4, 0.4) * s, vx: wind * 0.2, vy: rand(0.8, 2.2) * s, vz: 0, r: 5, gr: rand(1.2, 2.4), b: 0.25, size: rand(0.5, 0.9) * s * (0.4 + 0.6 * k), grow: -0.2 * s, life: rand(0.3, 0.7), a: 0.7, drag: 0.5, g: -1 });
        if (Math.random() < (f.small ? 0.18 : 0.6)) this.puff({ x: f.x, y: f.y + 1 * s, z: f.z }, 1, [0.09, 0.08, 0.07], { dx: wind * 0.5, dy: 1.6, size: 0.5 * s, grow: 2.4 * s, life: 3.6, a: 0.45 * k, drag: 0.4, spread: 0.2, fadeIn: 0.4 });
      }
    }
    this.fires = this.fires.filter((f) => f.forever || f.t <= 9);
    // grit drifting on the wind
    this.ambient += dt;
    while (this.ambient > 0.09) {
      this.ambient -= 0.09;
      const x = rand(-55, 55), z = rand(-210, -45);
      this.smoke.spawn({ x, y: rand(0.1, 1.2), z, vx: wind * rand(0.7, 1.3), vy: rand(-0.1, 0.25), vz: rand(-0.2, 0.2), r: 0.62, gr: 0.5, b: 0.34, size: rand(0.7, 2), grow: 2, life: rand(3, 6), a: 0.09, drag: 0, g: 0, spin: 0.2, fadeIn: 1.2 });
    }
    this.smoke.update(dt); this.glow.update(dt); this.fire.update(dt);
    for (const t of this.tracers) {
      if (!t.m.visible) continue;
      t.t += dt;
      const u = t.t / t.life;
      if (u >= 1) { t.m.visible = false; continue; }
      const len = Math.min(7, t.from.distanceTo(t.to) * 0.2);
      t.m.position.copy(t.from).lerp(t.to, u);
      t.m.lookAt(t.to);
      t.m.scale.set(1, 1, len);
      // keep a streak coming straight at you from filling the lens
      t.m.material.opacity = Math.min(1, t.m.position.distanceTo(cam.position) / 18);
    }
    for (const d of this.debris) {
      if (d.t > 4) { d.m.visible = false; continue; }
      d.t += dt;
      d.v.y -= 14 * dt;
      d.m.position.addScaledVector(d.v, dt);
      d.m.rotation.x += dt * 7; d.m.rotation.z += dt * 5;
      if (d.m.position.y < 0.05) { d.m.position.y = 0.05; d.v.multiplyScalar(0.3); d.v.y = Math.abs(d.v.y); }
    }
    for (const l of this.lights) {
      l.t += dt;
      l.l.intensity = l.t < 0.8 ? l.peak * Math.exp(-l.t * 6) : 0;
    }
  }
}
