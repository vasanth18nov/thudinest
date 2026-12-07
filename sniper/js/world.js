/* One Breath: draws the outpost. Static geometry is merged per material; scanned models are instanced. */
import * as THREE from '../vendor/three.js';
import { CONTAINER, rng } from './sim.js?v=1';

const V3 = THREE.Vector3;

/* value noise, shared by the ground shape and the weathering shaders */
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise2(x, y) {
  const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y) => noise2(x, y) * 0.55 + noise2(x * 2.13, y * 2.13) * 0.3 + noise2(x * 4.7, y * 4.7) * 0.15;
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* the lie of the land: flat inside the outpost, dunes and hills outside, the ridge the sniper lies on */
export function groundY(x, z) {
  const out = Math.max(ss(66, 120, Math.abs(x)), ss(222, 290, -z), ss(40, 90, z));
  let h = out * (fbm(x * 0.021, z * 0.021) * 17 - 3.5) + out * ss(180, 420, Math.hypot(x, z + 100)) * fbm(x * 0.008 + 7, z * 0.008) * 34;
  // the ridge: its crest at 11.7 m under the nest, falling away to the yard
  const side = 1 - ss(14, 46, Math.abs(x));
  const fall = 1 - ss(1.5, 30, -z);
  const rough = (fbm(x * 0.19, z * 0.19) - 0.5) * 2.4 * ss(1.8, 8, Math.hypot(x, z + 1));
  if (z < 40 && side > 0) h = Math.max(h, side * fall * (11.75 + rough) * (1 - ss(14, 36, z)));
  return h;
}

/* the shaders read their noise from a small texture: far cheaper than working it out for every pixel.
   red: three octaves, one unit per cell, repeating every 32; green: one octave, repeating every 64 */
let noiseTex = null;
function noiseTexture() {
  if (noiseTex) return noiseTex;
  const N = 256, data = new Uint8Array(N * N * 4);
  const lat = (x, y, period) => {
    const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const h = (a, b) => hash(((a % period) + period) % period, ((b % period) + period) % period + period * 0.37);
    const a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, u = x / N, v = y / N;
    data[i] = (lat(u * 32, v * 32, 32) * 0.55 + lat(u * 64, v * 64, 64) * 0.3 + lat(u * 128, v * 128, 128) * 0.15) * 255;
    data[i + 1] = lat(u * 64, v * 64, 64) * 255;
    data[i + 3] = 255;
  }
  noiseTex = new THREE.DataTexture(data, N, N);
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.magFilter = THREE.LinearFilter; noiseTex.minFilter = THREE.LinearMipmapLinearFilter; noiseTex.generateMipmaps = true;
  noiseTex.needsUpdate = true;
  return noiseTex;
}
const NOISE_GLSL = `
uniform sampler2D uN;
float vn(vec2 p){ return texture2D(uN, p/64.0).g; }
float fbm3(vec2 p){ return texture2D(uN, p/32.0).r; }
`;

/* dust at the foot, rain streaks, patchy tone: applied to every built thing */
export function weather(mat, o = {}) {
  const dust = new THREE.Color(o.dust ?? 0x8a6a48);
  const k = o.k ?? 1;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uDust = { value: dust };
    sh.uniforms.uN = { value: noiseTexture() };
    if (o.rust) { sh.uniforms.uRust = { value: o.rust }; sh.uniforms.uRustAmt = { value: o.rustAmt ?? 0.5 }; }
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWw;\nvarying vec3 vWn;')
      .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wp = vec4(transformed,1.0); vec3 n = objectNormal;
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp; n = mat3(instanceMatrix) * n;
        #endif
        vWw = (modelMatrix * wp).xyz; vWn = normalize(mat3(modelMatrix) * n); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWw; varying vec3 vWn; uniform vec3 uDust;
      ${o.rust ? 'uniform sampler2D uRust; uniform float uRustAmt;' : ''}
      ${NOISE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float along = vWw.x + vWw.z;
        ${o.rust ? `
        vec2 ruv = vec2(along, vWw.y) * 0.42;
        vec3 rc = texture2D(uRust, ruv).rgb;
        float rm = smoothstep(0.62 - uRustAmt*0.25, 0.82 - uRustAmt*0.1, fbm3(vec2(along*0.9, vWw.y*1.6)) + (vn(vec2(along*7.0, vWw.y*0.7))-0.5)*0.35);
        diffuseColor.rgb *= 0.72 + dot(rc, vec3(0.9));
        diffuseColor.rgb = mix(diffuseColor.rgb, rc*vec3(0.78,0.62,0.52), rm*0.85);` : ''}
        float patchy = fbm3(vec2(along*0.35, vWw.y*0.5));
        diffuseColor.rgb *= mix(1.0, 0.78 + 0.44*patchy, ${k.toFixed(2)});
        float side = 1.0 - abs(vWn.y);
        float streak = smoothstep(0.55, 0.9, vn(vec2(along*3.3, vWw.y*0.22))) * smoothstep(0.35, 0.65, vn(vec2(along*0.8, vWw.y*0.6)));
        diffuseColor.rgb *= 1.0 - 0.34 * streak * side * ${k.toFixed(2)};
        float foot = (1.0 - smoothstep(0.05, 0.55 + fbm3(vec2(along*1.7, 0.0))*0.9, vWw.y)) * side;
        diffuseColor.rgb = mix(diffuseColor.rgb, uDust, foot * 0.7 * ${k.toFixed(2)});
        float lie = smoothstep(0.6, 1.0, vWn.y) * smoothstep(0.45, 0.8, fbm3(vWw.xz*0.9));
        diffuseColor.rgb = mix(diffuseColor.rgb, uDust, lie * 0.45 * ${k.toFixed(2)});
      }`);
  };
  mat.customProgramCacheKey = () => `w-${o.rust ? 'r' : ''}-${k}`;
  return mat;
}

function canvasTex(w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

/* UVs from world position, so a texture keeps its true size on any box */
function worldUV(geo, scale, rot = false) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay > ax && ay > az) { u = p.getX(i); v = p.getZ(i); } else if (ax > az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); }
    if (rot) { const t = u; u = v; v = t; }
    uv[i * 2] = u / scale; uv[i * 2 + 1] = v / scale;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

export function makeMaterials(A) {
  const T = A.tex;
  const pbr = (name, o = {}) => {
    const t = T[name];
    return new THREE.MeshStandardMaterial({ map: t.diff, normalMap: t.nor, roughnessMap: t.arm, aoMap: t.arm, roughness: o.roughness ?? 1, metalness: o.metalness ?? 0, color: o.color ?? 0xffffff, envMapIntensity: o.env ?? 1 });
  };
  const std = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });
  const rustTex = T.rust.diff;
  const M = {
    beige: weather(pbr('beige', { color: 0xf0e2c8 })),
    plaster: weather(pbr('plaster', { color: 0xd8d4c4 })),
    concrete: weather(pbr('concrete', { color: 0xc9c2b4 })),
    wallc: weather(pbr('concrete', { color: 0xb6ac9a })),
    iron: weather(pbr('iron', { metalness: 0.45, roughness: 0.9, color: 0xc8ccd0 }), { rust: rustTex, rustAmt: 0.05 }),
    roofiron: weather(pbr('iron', { metalness: 0.5, color: 0x9a9690 }), { rust: rustTex, rustAmt: 0.65 }),
    planks: weather(pbr('planks', { color: 0xcdb493 })),
    rust: weather(pbr('rust', { metalness: 0.5, color: 0xcccccc }), { k: 0.6 }),
    steel: weather(std(0x4a4d4e, 0.55, { metalness: 0.7 }), { rust: rustTex, rustAmt: 0.55 }),
    dark: std(0x17150f, 0.9),
    roofflat: weather(pbr('concrete', { color: 0x6d665a })),
    glass: std(0x0b0f12, 0.08, { metalness: 0.85, envMapIntensity: 1.6 }),
    litwin: std(0x2a1d0c, 0.4, { emissive: 0xffb257, emissiveIntensity: 0 }),
    frame: weather(std(0x5b5446, 0.7)),
    doorpaint: weather(std(0x3d5360, 0.55, { metalness: 0.4 }), { rust: rustTex, rustAmt: 0.6 }),
    rubber: std(0x16161a, 0.92),
    wire: std(0x8a8a86, 0.4, { metalness: 0.85 }),
  };
  const paint = {};
  M.paint = (hex, amt = 0.25) => (paint[hex] ||= weather(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.62, metalness: 0.35, normalMap: T.iron.nor, normalScale: new THREE.Vector2(0.25, 0.25) }), { rust: rustTex, rustAmt: amt }));
  // woven cloth for sandbags, tents and truck canvas
  const weave = canvasTex(256, 256, (g, w, h) => {
    const R = rng(7);
    g.fillStyle = '#b8ab8a'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(60,48,28,${0.12 + R() * 0.2})`; g.fillRect(0, y, w, 1); }
    for (let x = 0; x < w; x += 3) { g.fillStyle = `rgba(255,244,214,${0.06 + R() * 0.14})`; g.fillRect(x, 0, 1, h); }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '40,30,16' : '220,205,170'},${R() * 0.1})`; const s = 0.6 + R() * 3.5; g.beginPath(); g.arc(R() * w, R() * h, s, 0, 7); g.fill(); }
  });
  M.sandbag = weather(std(0x877a5c, 0.98, { map: weave, bumpMap: weave, bumpScale: 2.2, envMapIntensity: 0.7 }), { k: 0.9 });
  M.canvas = weather(std(0x8d8660, 0.95, { map: weave, bumpMap: weave, bumpScale: 0.8, side: THREE.DoubleSide }));
  const link = canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = '#a7a69c'; g.lineWidth = 5;
    for (let i = -1; i <= 2; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + 128, 128); g.stroke(); g.beginPath(); g.moveTo(i * 64 + 128, 0); g.lineTo(i * 64, 128); g.stroke(); }
  });
  M.link = std(0xb9b6a8, 0.5, { map: link, metalness: 0.7, alphaTest: 0.4, side: THREE.DoubleSide });
  return M;
}

/* the geometry of one filled sandbag: a squashed, pinched cushion */
function sandbagGeo() {
  const g = new THREE.BoxGeometry(0.62, 0.24, 0.38, 8, 4, 6);
  const p = g.attributes.position, v = new V3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const nx = v.x / 0.31, ny = v.y / 0.12, nz = v.z / 0.19;
    v.y *= 1 - 0.3 * Math.pow(Math.abs(nx), 4) - 0.2 * Math.pow(Math.abs(nz), 4);
    v.z *= 1 - 0.22 * Math.pow(Math.abs(nx), 6) - 0.2 * ny * ny;
    v.x *= 1 - 0.1 * ny * ny - 0.08 * nz * nz;
    v.y += (noise2(v.x * 23 + 3, v.z * 23) - 0.5) * 0.022;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export class World {
  constructor(scene, A, M, items, lite) {
    this.scene = scene; this.A = A; this.M = M; this.lite = lite;
    this.group = new THREE.Group(); scene.add(this.group);
    this.batches = new Map(); this.inst = new Map();
    this.barrels = new Map(); this.lamps = []; this.anim = []; this.lights = [];
    this.R = rng(1234);
    this.terrain();
    for (const o of items) this[`_${o.t}`]?.(o);
    this.nest();
    this.nature();
    this.flush();
  }

  /* ---- batching ---- */
  add(mat, geo, uvScale = 3, o = {}) {
    if (geo.index) geo = geo.toNonIndexed();
    if (uvScale) worldUV(geo, uvScale, o.rot);
    let b = this.batches.get(mat);
    if (!b) this.batches.set(mat, (b = { list: [], cast: o.cast !== false }));
    b.list.push(geo);
    return geo;
  }
  box(mat, x, y, z, w, h, d, uv = 3, ry = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (ry) g.rotateY(ry);
    g.translate(x, y + h / 2, z);
    return this.add(mat, g, uv);
  }
  cyl(mat, x, y, z, r0, r1, h, seg = 12, uv = 2) {
    const g = new THREE.CylinderGeometry(r1, r0, h, seg);
    g.translate(x, y + h / 2, z);
    return this.add(mat, g, uv);
  }
  rod(mat, a, b, r = 0.05, seg = 6) {
    const A = new V3(...a), d = new V3(...b).sub(A), len = d.length();
    const g = new THREE.CylinderGeometry(r, r, len, seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize()));
    g.translate(A.x + d.x * len / 2, A.y + d.y * len / 2, A.z + d.z * len / 2);
    return this.add(mat, g, 1);
  }
  place(name, x, y, z, ry = 0, s = 1, o = {}) {
    const key = name + (o.cast === false ? ':n' : '') + (o.tint ? `:${o.tint}` : '');
    let e = this.inst.get(key);
    if (!e) this.inst.set(key, (e = { name, list: [], o }));
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, ry, o.rz || 0, 'YXZ'));
    const sc = Array.isArray(s) ? new V3(...s) : new V3(s, s, s);
    e.list.push(new THREE.Matrix4().compose(new V3(x, y, z), q, sc));
  }
  flush() {
    (this.bushes || []).forEach((all, cast) => {
      const sectors = new Map();
      for (const m of all) { const k = `${Math.floor((m.elements[12] + 60) / 120)},${Math.floor(m.elements[14] / 140)}`; (sectors.get(k) || sectors.set(k, []).get(k)).push(m); }
      for (const list of sectors.values()) {
        const im = new THREE.InstancedMesh(this.bushGeo, this.bushMat, list.length);
        list.forEach((m, i) => im.setMatrixAt(i, m));
        im.castShadow = !!cast; im.receiveShadow = true;
        im.computeBoundingSphere();
        this.group.add(im);
      }
    });
    for (const [mat, b] of this.batches) {
      const geo = THREE.mergeGeometries(b.list, false);
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = b.cast; m.receiveShadow = true;
      this.group.add(m);
    }
    for (const all of this.inst.values()) {
      const sectors = new Map();
      for (const m4 of all.list) {
        const key = all.list.length > 12 ? `${Math.floor((m4.elements[12] + 60) / 120)},${Math.floor(m4.elements[14] / 140)}` : 'one';
        (sectors.get(key) || sectors.set(key, []).get(key)).push(m4);
      }
      const model = this.A.models[all.name];
      for (const e of [...sectors.values()].map((list) => ({ list, o: all.o }))) for (const part of model.parts) {
        let mat = part.material;
        if (e.o.tint) { mat = mat.clone(); mat.color.set(e.o.tint); }
        const im = new THREE.InstancedMesh(part.geometry, mat, e.list.length);
        e.list.forEach((m4, i) => im.setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(m4, part.matrix)));
        im.castShadow = e.o.cast !== false; im.receiveShadow = true;
        im.computeBoundingSphere();
        this.group.add(im);
      }
    }
  }

  /* ---- the ground ---- */
  terrain() {
    const T = this.A.tex;
    const make = (size, seg, cx, cz) => {
      const g = new THREE.PlaneGeometry(size, size, seg, seg);
      g.rotateX(-Math.PI / 2);
      return g.translate(cx, 0, cz);
    };
    // fine in the middle, coarse far out
    const g = make(1800, this.lite ? 200 : 300, 0, -100);
    const p = g.attributes.position, uv = g.attributes.uv;
    // pull the grid toward the outpost so the ridge and yard get the detail
    const warp = (v) => { const u = v / 900; return Math.sign(u) * (Math.abs(u) * 0.16 + Math.pow(Math.abs(u), 3) * 0.84) * 900; };
    for (let i = 0; i < p.count; i++) {
      const x = warp(p.getX(i)), z = warp(p.getZ(i) + 100) - 100;
      p.setXYZ(i, x, groundY(x, z), z);
      uv.setXY(i, x / 3.6, z / 3.6);
    }
    g.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ map: T.sand.diff, normalMap: T.sand.nor, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.97, metalness: 0 });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uN = { value: noiseTexture() };
      sh.uniforms.tDry = { value: T.dry.diff };
      sh.uniforms.tRocks = { value: T.rocks.diff };
      sh.uniforms.tRoad = { value: T.road.diff };
      sh.uniforms.tCliff = { value: T.cliffface.diff };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWw; varying float vSlope;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvWw = (modelMatrix*vec4(transformed,1.0)).xyz; vSlope = 1.0 - normalize(objectNormal).y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWw; varying float vSlope; uniform sampler2D tDry, tRocks, tRoad, tCliff;
        ${NOISE_GLSL}`)
        .replace('#include <map_fragment>', `
        vec2 w = vWw.xz;
        float n1 = fbm3(w*0.045), n2 = fbm3(w*0.19 + 17.0), n3 = fbm3(w*0.011 + 3.0);
        vec3 sand = texture2D(map, w/3.6).rgb;
        sand = mix(sand, texture2D(map, w/27.0).rgb, 0.4);
        vec3 dry = texture2D(tDry, w/7.5).rgb;
        vec3 col = mix(sand*vec3(0.84,0.8,0.72), dry*vec3(0.86,0.82,0.74), smoothstep(0.42, 0.62, n1));
        vec3 rk = texture2D(tRocks, w/4.5).rgb;
        col = mix(col, rk*vec3(0.82,0.72,0.6), smoothstep(0.58, 0.72, n2) * 0.75);
        // the beaten road through the gate, and the trodden yard
        float rx = abs(vWw.x - sin(vWw.z*0.021)*1.2);
        float road = (1.0 - smoothstep(2.4, 5.2, rx + (n2-0.5)*3.0)) * step(vWw.z, -34.0);
        float yard = (1.0 - smoothstep(35.0, 62.0, abs(vWw.x))) * smoothstep(-225.0,-200.0,vWw.z) * (1.0 - smoothstep(-70.0,-56.0,vWw.z));
        vec3 rd = texture2D(tRoad, w/4.2).rgb;
        col = mix(col, rd*vec3(0.95,0.84,0.68), road*0.85);
        col = mix(col, col*0.86, yard * smoothstep(0.35,0.7,n1));
        float ruts = (1.0 - smoothstep(0.12, 0.45, abs(rx - 1.15 + (n2-0.5)*0.3))) * step(vWw.z, -34.0);
        col *= 1.0 - ruts*0.22;
        float steep = smoothstep(0.12, 0.34, vSlope + (n2-0.5)*0.1);
        vec3 cl = texture2D(tCliff, vec2(vWw.x+vWw.z, vWw.y*1.4)/9.0).rgb;
        col = mix(col, cl*1.1, steep);
        col *= 0.68 + 0.56*n3;
        col *= 0.9 + 0.2*vn(w*1.7);
        diffuseColor.rgb *= col;`);
    };
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    this.group.add(m);
  }

  /* ---- buildings ---- */
  _building(o) {
    const M = this.M, { x, z, w, d, h } = o;
    const wall = M[o.mat], uv = o.mat === 'iron' ? 2.2 : 3.2;
    this.box(wall, x, 0, z, w, h, d, uv);
    this.box(M.concrete, x, 0, z, w + 0.16, 0.35, d + 0.16, 2);
    // roof slab and parapet
    this.box(M.roofflat, x, h - 0.02, z, w - 0.3, 0.06, d - 0.3, 3);
    for (const [px, pz, pw, pd] of [[0, d / 2 - 0.12, w, 0.24], [0, -d / 2 + 0.12, w, 0.24], [-w / 2 + 0.12, 0, 0.24, d - 0.48], [w / 2 - 0.12, 0, 0.24, d - 0.48]]) {
      this.box(wall, x + px, h, z + pz, pw, 0.5, pd, uv);
      this.box(M.concrete, x + px, h + 0.5, z + pz, pw + 0.08, 0.07, pd + 0.08, 1.4);
    }
    this.box(M.concrete, x, h - 0.28, z + d / 2 + 0.03, w + 0.1, 0.14, 0.08, 1.4);
    const R = this.R;
    const front = z + d / 2;
    if (o.big) {
      // warehouse: a rolling door, half open, and high vents
      this.box(M.dark, x - 3, 0, front + 0.01, 5.2, 4.2, 0.06, 0);
      this.box(M.doorpaint, x - 3, 2.2, front + 0.08, 5.2, 2.0, 0.06, 1.2);
      for (let k = 0; k < 8; k++) this.box(M.steel, x - 3, 2.2 + k * 0.25, front + 0.12, 5.2, 0.04, 0.03, 1);
      for (const sx of [-5.68, -0.32]) this.box(M.steel, x + sx, 0, front + 0.1, 0.16, 4.5, 0.16, 1);
      this.box(M.steel, x - 3, 4.3, front + 0.2, 5.7, 0.4, 0.4, 1);
      for (let k = 0; k < 4; k++) this.window(x + 2.5 + k * 2.2, 4.8, front, 1.4, 0.9, k);
    } else {
      const floors = o.floors || 1;
      const doorX = x + (R() - 0.5) * (w - 4);
      for (let f = 0; f < floors; f++) {
        const y = f === 0 ? 1.15 : 4.1;
        const n = Math.floor((w - 1.4) / 2.7);
        for (let k = 0; k < n; k++) {
          const wx = x - ((n - 1) / 2) * 2.7 + k * 2.7;
          if (f === 0 && Math.abs(wx - doorX) < 1.5) continue;
          this.window(wx, y, front, 1.1, 1.25, (R() * 10) | 0);
        }
      }
      this.box(M.frame, doorX, 0, front + 0.02, 1.42, 2.38, 0.12, 1);
      this.box(M.dark, doorX, 0, front + 0.05, 1.18, 2.24, 0.1, 0);
      this.box(M.doorpaint, doorX - 0.12, 0, front + 0.11, 0.92, 2.22, 0.05, 1.2);
      this.box(M.concrete, doorX, 0, front + 0.45, 1.8, 0.14, 0.8, 1);
      this.box(M.roofiron, doorX, 2.55, front + 0.5, 2.0, 0.07, 1.0, 1.2);
      for (const sx of [-0.9, 0.9]) this.rod(M.steel, [doorX + sx, 2.2, front], [doorX + sx, 2.56, front + 0.85], 0.025);
    }
    // side windows
    for (const side of [-1, 1]) for (let f = 0; f < (o.floors || 1); f++) this.sideWindow(x + side * w / 2, f === 0 ? 1.2 : 4.1, z + (R() - 0.5) * (d - 3), side);
    // pipes, cables, rooftop clutter
    const px = x + w / 2 - 0.3;
    this.rod(M.steel, [px, 0, front + 0.1], [px, h + 0.2, front + 0.1], 0.065);
    this.cyl(M.rust, x - w / 2 + 1.6, h + 0.05, z - d / 2 + 1.6, 0.7, 0.7, 1.15, 16);
    this.box(M.steel, x + w / 2 - 2, h, z - d / 2 + 1.4, 1.2, 0.75, 0.8, 1);
    this.rod(M.steel, [x - w / 2 + 0.5, h, z - 1], [x - w / 2 + 0.5, h + 2.6, z - 1], 0.025);
    for (let k = 0; k < 3; k++) this.rod(M.steel, [x - w / 2 + 0.2, h + 2.0 + k * 0.25, z - 1], [x - w / 2 + 0.8, h + 2.0 + k * 0.25, z - 1], 0.012);
    if (!o.big && R() < 0.8) {
      const ax = x - w / 2 + 1.2 + R() * (w - 2.4);
      this.box(M.frame, ax, (o.floors === 2 ? 3.0 : 2.75), front + 0.2, 0.85, 0.55, 0.36, 1);
      this.box(M.dark, ax, (o.floors === 2 ? 3.07 : 2.82), front + 0.39, 0.5, 0.4, 0.02, 0);
    }
  }
  window(x, y, front, w, h, k) {
    const M = this.M;
    this.box(M.frame, x, y - 0.1, front + 0.02, w + 0.2, h + 0.2, 0.1, 1);
    const lit = k % 7 === 2;
    this.box(lit ? M.litwin : M.glass, x, y, front + 0.06, w, h, 0.04, 0);
    this.box(M.frame, x, y, front + 0.09, 0.05, h, 0.03, 1);
    this.box(M.frame, x, y + h * 0.55, front + 0.09, w, 0.05, 0.03, 1);
    this.box(M.concrete, x, y - 0.18, front + 0.12, w + 0.34, 0.09, 0.26, 1);
    if (k % 5 === 0) { this.box(M.planks, x, y + h * 0.18, front + 0.12, w + 0.12, 0.18, 0.04, 1, 0); this.box(M.planks, x, y + h * 0.66, front + 0.13, w + 0.12, 0.17, 0.04, 1); }
    if (k % 4 === 1) for (let i = 0; i < 4; i++) this.rod(M.steel, [x - w / 2 + (i + 0.5) * w / 4, y, front + 0.14], [x - w / 2 + (i + 0.5) * w / 4, y + h, front + 0.14], 0.012);
  }
  sideWindow(x, y, z, side) {
    const M = this.M;
    this.box(M.frame, x + side * 0.02, y - 0.1, z, 0.1, 1.35, 1.2, 1);
    this.box(M.glass, x + side * 0.06, y, z, 0.04, 1.15, 1.0, 0);
    this.box(M.concrete, x + side * 0.12, y - 0.18, z, 0.26, 0.09, 1.34, 1);
  }

  _container(o) {
    const M = this.M, L = CONTAINER;
    const mat = M.paint(o.color, 0.22);
    const w = o.axis === 'x' ? L.l : L.w, d = o.axis === 'x' ? L.w : L.l;
    this.box(mat, o.x, o.y + 0.08, o.z, w - 0.14, L.h - 0.16, d - 0.14, 2.4);
    // corrugated sides
    const ribs = (alongX, len, offset) => {
      for (let u = -len / 2 + 0.3; u <= len / 2 - 0.3; u += 0.3) for (const s of [-1, 1]) {
        if (alongX) this.box(mat, o.x + u, o.y + 0.14, o.z + s * offset, 0.14, L.h - 0.3, 0.07, 2.4);
        else this.box(mat, o.x + s * offset, o.y + 0.14, o.z + u, 0.07, L.h - 0.3, 0.14, 2.4);
      }
    };
    ribs(o.axis === 'x', L.l, L.w / 2 - 0.06);
    // frame rails and corner posts
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.box(mat, o.x + sx * (w / 2 - 0.07), o.y, o.z + sz * (d / 2 - 0.07), 0.16, L.h, 0.16, 2);
    for (const y of [0, L.h - 0.13]) {
      for (const s of [-1, 1]) { this.box(mat, o.x, o.y + y, o.z + s * (d / 2 - 0.05), w, 0.13, 0.1, 2); this.box(mat, o.x + s * (w / 2 - 0.05), o.y + y, o.z, 0.1, 0.13, d, 2); }
    }
    // locking bars on the end facing you
    if (o.axis === 'z') for (const bx of [-0.8, -0.3, 0.3, 0.8]) this.rod(M.steel, [o.x + bx, o.y + 0.1, o.z + d / 2 + 0.02], [o.x + bx, o.y + L.h - 0.1, o.z + d / 2 + 0.02], 0.028);
  }

  _tower(o) {
    const M = this.M, { x, z, h } = o;
    for (const sx of [-1.5, 1.5]) for (const sz of [-1.5, 1.5]) {
      this.box(M.planks, x + sx, 0, z + sz, 0.22, h + 2.5, 0.22, 1.5);
      this.box(M.concrete, x + sx, 0, z + sz, 0.5, 0.25, 0.5, 1);
    }
    for (let y = 0.4; y + 2.6 < h; y += 2.6) for (const s of [-1.5, 1.5]) {
      this.rod(M.planks, [x - 1.5, y, z + s], [x + 1.5, y + 2.4, z + s], 0.05); this.rod(M.planks, [x + 1.5, y, z + s], [x - 1.5, y + 2.4, z + s], 0.05);
      this.rod(M.planks, [x + s, y, z - 1.5], [x + s, y + 2.4, z + 1.5], 0.05); this.rod(M.planks, [x + s, y, z + 1.5], [x + s, y + 2.4, z - 1.5], 0.05);
    }
    this.box(M.planks, x, h - 0.18, z, 3.6, 0.18, 3.6, 1.5);
    for (const [px, pz, w, d] of [[0, 1.7, 3.6, 0.08], [0, -1.7, 3.6, 0.08], [-1.7, 0, 0.08, 3.4], [1.7, 0, 0.08, 3.4]]) {
      this.box(M.planks, x + px, h + 0.92, z + pz, w + 0.04, 0.13, d + 0.04, 1.5);
      this.box(M.planks, x + px, h + 0.55, z + pz, w, 0.18, d, 1.5);
    }
    this.box(M.roofiron, x, h + 2.5, z, 4.2, 0.1, 4.2, 1.6);
    this.box(M.roofiron, x, h + 2.6, z, 2.6, 0.1, 2.6, 1.6);
    // ladder
    for (const s of [-0.25, 0.25]) this.rod(M.steel, [x + s, 0, z - 1.95], [x + s, h + 0.9, z - 1.75], 0.03);
    for (let y = 0.35; y < h; y += 0.35) this.rod(M.steel, [x - 0.25, y, z - 1.95 + (y / h) * 0.18], [x + 0.25, y, z - 1.95 + (y / h) * 0.18], 0.018);
  }

  _watertank(o) {
    const M = this.M, { x, z, h } = o;
    for (const sx of [-1.8, 1.8]) for (const sz of [-1.8, 1.8]) this.box(M.steel, x + sx, 0, z + sz, 0.24, h, 0.24, 1);
    for (let y = 0.5; y < h - 3; y += 3.4) for (const s of [-1.8, 1.8]) { this.rod(M.steel, [x - 1.8, y, z + s], [x + 1.8, y + 3, z + s], 0.045); this.rod(M.steel, [x + s, y, z - 1.8], [x + s, y + 3, z + 1.8], 0.045); this.rod(M.steel, [x + 1.8, y, z + s], [x - 1.8, y + 3, z + s], 0.045); }
    this.box(M.steel, x, h - 0.2, z, 5.6, 0.2, 5.6, 1.5);
    this.cyl(M.rust, x, h, z - 0.4, 2.05, 2.05, 3.2, 28, 2.5);
    this.cyl(M.rust, x, h + 3.2, z - 0.4, 2.2, 0.15, 0.7, 28, 2.5);
    for (const y of [0.15, 1.6, 3.0]) this.cyl(M.steel, x, h + y, z - 0.4, 2.09, 2.09, 0.1, 28, 1);
    for (let a = -2.75; a <= 2.76; a += 0.55) for (const s of [-2.75, 2.75]) { this.rod(M.steel, [x + a, h, z + s], [x + a, h + 0.95, z + s], 0.025); this.rod(M.steel, [x + s, h, z + a], [x + s, h + 0.95, z + a], 0.025); }
    for (const s of [-2.75, 2.75]) { this.rod(M.steel, [x - 2.75, h + 0.95, z + s], [x + 2.75, h + 0.95, z + s], 0.035); this.rod(M.steel, [x + s, h + 0.95, z - 2.75], [x + s, h + 0.95, z + 2.75], 0.035); }
  }

  coil(x0, z0, x1, z1, y, r) {
    const len = Math.hypot(x1 - x0, z1 - z0), turns = Math.floor(len / 0.42), pts = [];
    const dx = (x1 - x0) / len, dz = (z1 - z0) / len;
    for (let i = 0; i <= turns * 10; i++) {
      const a = (i / 10) * Math.PI * 2, u = (i / (turns * 10)) * len + Math.cos(a) * 0.12;
      pts.push(new V3(x0 + dx * u - dz * Math.sin(a) * r, y + Math.cos(a) * r, z0 + dz * u + dx * Math.sin(a) * r));
    }
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 10, 0.012, 3, false);
    this.add(this.M.wire, g, 0, { cast: false });
  }

  _wall(o) {
    const M = this.M, w = o.x1 - o.x0, d = o.z1 - o.z0, alongX = w > d, len = alongX ? w : d;
    this.box(M.wallc, (o.x0 + o.x1) / 2, 0, (o.z0 + o.z1) / 2, w, o.h, d, 3.4);
    for (let u = 0; u <= len; u += 6) {
      const x = alongX ? o.x0 + u : (o.x0 + o.x1) / 2, z = alongX ? (o.z0 + o.z1) / 2 : o.z0 + u;
      this.box(M.concrete, x, 0, z, 0.85, o.h + 0.22, 0.85, 1.6);
    }
    this.coil((o.x0 + (alongX ? 0 : o.x1)) / (alongX ? 1 : 2), (o.z0 + (alongX ? o.z1 : 0)) / (alongX ? 2 : 1), alongX ? o.x1 : (o.x0 + o.x1) / 2, alongX ? (o.z0 + o.z1) / 2 : o.z1, o.h + 0.3, 0.28);
  }

  _fence(o) {
    const M = this.M, len = o.x1 - o.x0, h = 2.2;
    const g = new THREE.PlaneGeometry(len, h);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len / 0.16, uv.getY(i) * h / 0.16);
    g.translate(o.x0 + len / 2, h / 2 + 0.06, o.z);
    this.add(M.link, g, 0, { cast: false });
    for (let x = o.x0; x <= o.x1 + 0.1; x += 3.2) this.rod(M.steel, [x, 0, o.z], [x, h + 0.35, o.z], 0.045);
    this.rod(M.steel, [o.x0, h + 0.08, o.z], [o.x1, h + 0.08, o.z], 0.03);
    this.coil(o.x0, o.z, o.x1, o.z, h + 0.4, 0.22);
  }

  _truck(o) {
    const M = this.M, { x, z } = o;
    const paint = M.paint(o.color, 0.3);
    this.box(M.steel, x, 0.65, z, 1.4, 0.35, 6.0, 1);
    // cab (nose toward -z) and bonnet
    this.box(paint, x, 1.0, z - 1.75, 2.3, 0.85, 1.5, 2);
    this.box(paint, x, 1.85, z - 1.6, 2.2, 0.85, 1.2, 2);
    this.box(M.glass, x, 1.98, z - 2.215, 1.9, 0.6, 0.05, 0);
    for (const s of [-1.115, 1.115]) this.box(M.glass, x + s, 1.98, z - 1.55, 0.04, 0.56, 0.9, 0);
    this.box(paint, x, 1.0, z - 2.9, 1.7, 0.7, 0.8, 2);
    this.box(M.steel, x, 0.75, z - 3.35, 2.35, 0.28, 0.18, 1);
    this.box(M.dark, x, 1.08, z - 3.31, 1.2, 0.5, 0.03, 0);
    // bed and canvas
    this.box(paint, x, 1.0, z + 0.9, 2.45, 0.12, 4.0, 2);
    for (const s of [-1.18, 1.18]) this.box(paint, x + s, 1.12, z + 0.9, 0.09, 0.6, 4.0, 2);
    this.box(paint, x, 1.12, z + 2.86, 2.36, 0.6, 0.09, 2);
    const cover = new THREE.CylinderGeometry(1.22, 1.22, 3.9, 14, 6, true, -Math.PI / 2, Math.PI);
    cover.rotateX(-Math.PI / 2);
    const p = cover.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 - 0.045 * Math.abs(Math.sin(p.getZ(i) * 3.2)); p.setXY(i, p.getX(i) * k, p.getY(i) * k * 0.95); }
    cover.computeVertexNormals();
    cover.translate(x, 1.75, z + 0.9);
    this.add(M.canvas, cover, 1.2);
    for (const [wx, wz] of [[-1.15, -2.5], [1.15, -2.5], [-1.15, 0.9], [1.15, 0.9], [-1.15, 2.2], [1.15, 2.2]]) {
      const tyre = new THREE.TorusGeometry(0.4, 0.18, 10, 22);
      tyre.rotateY(Math.PI / 2); tyre.translate(x + wx, 0.58, z + wz);
      this.add(M.rubber, tyre, 0);
      const hub = new THREE.CylinderGeometry(0.3, 0.3, 0.3, 14);
      hub.rotateZ(Math.PI / 2); hub.translate(x + wx, 0.58, z + wz);
      this.add(paint, hub, 1);
    }
    for (const s of [-0.85, 0.85]) this.box(M.glass, x + s, 1.35, z - 3.32, 0.22, 0.2, 0.04, 0);
  }

  _car(o) { this.place('car', o.x, 0, o.z, o.ry); }

  _sandbags(o, floor = 0) {
    const R = this.R;
    const rows = 6, step = 0.5;
    for (let r = 0; r < rows; r++) {
      const n = Math.floor(o.len / step) + (r % 2 ? 0 : 0);
      for (let i = 0; i < n - (r % 2); i++) {
        const x = o.x - (n * step) / 2 + step / 2 + i * step + (r % 2) * step / 2;
        this.bag(x + (R() - 0.5) * 0.06, floor + 0.09 + r * 0.17, o.z + (R() - 0.5) * 0.09, (R() - 0.5) * 0.22, 1.08);
      }
    }
  }
  bag(x, y, z, ry, s = 1) {
    this.bagGeo ||= sandbagGeo();
    const g = this.bagGeo.clone();
    g.scale(s, s, s); g.rotateY(ry); g.translate(x, y, z);
    this.add(this.M.sandbag, g, 0);
  }

  _barrier(o) { this.place('barrier', o.x, 0, o.z, (this.R() - 0.5) * 0.08, 1.22); }
  _prop(o) { this.place(o.m, o.x, o.y, o.z, o.ry, o.s); }

  _redbarrel(o) {
    const model = this.A.models.barrelRed;
    const g = new THREE.Group();
    g.position.set(o.x, o.y, o.z);
    for (const part of model.parts) {
      const mat = (this.redMat ||= (() => { const m = part.material.clone(); m.color.set(0xff4630); m.emissive = new THREE.Color(0x3a0500); return m; })());
      const mesh = new THREE.Mesh(part.geometry, mat);
      mesh.applyMatrix4(part.matrix);
      mesh.castShadow = mesh.receiveShadow = true;
      g.add(mesh);
    }
    this.group.add(g);
    this.barrels.set(`${o.x},${o.z}`, g);
  }
  removeBarrel(b) {
    const g = this.barrels.get(`${b.x},${b.z}`);
    if (g) g.visible = false;
  }

  _lamp(o) {
    const M = this.M, { x, z } = o;
    this.rod(M.steel, [x, 0, z - 0.45], [x, 4.7, z - 0.45], 0.06);
    this.rod(M.steel, [x, 4.7, z - 0.45], [x, 4.65, z], 0.04);
    const head = new THREE.Group(); head.position.set(x, 4.4, z);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.26, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0x2f3438, metalness: 0.7, roughness: 0.4, side: THREE.DoubleSide }));
    shade.position.y = 0.16;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), new THREE.MeshStandardMaterial({ color: 0xdedbd0, emissive: 0xffd9a0, emissiveIntensity: 0, roughness: 0.2 }));
    head.add(shade, bulb);
    this.group.add(head);
    // the pool of light and the beam in the dust, only at night
    const cone = new THREE.Mesh(new THREE.ConeGeometry(3.4, 4.4, 24, 1, true), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      uniforms: { c: { value: new THREE.Color(0xffc477) }, k: { value: 0.07 } },
      vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = position.y/4.4+0.5; vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = -mv.xyz; gl_Position = projectionMatrix*mv; }',
      fragmentShader: 'uniform vec3 c; uniform float k; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float e = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(c*k*vY*vY*e*e, 1.0); }',
    }));
    cone.position.set(x, 2.2, z);
    cone.visible = false;
    this.group.add(cone);
    const light = new THREE.PointLight(0xffb668, 0, 26, 1.6);
    light.position.set(x, 4.15, z + 0.1);
    this.lamps.push({ head, bulb, cone, light, on: true });
  }
  setNight(night) {
    this.night = night;
    for (const l of this.lamps) {
      l.on = true;
      l.bulb.material.emissiveIntensity = night ? 14 : 0;
      l.cone.visible = night;
      l.light.intensity = night ? 90 : 0;
      if (night) this.group.add(l.light); else this.group.remove(l.light);
    }
    this.M.litwin.emissiveIntensity = night ? 3.2 : 0;
    if (this.fire) { this.fire.light.intensity = night ? 40 : 0; if (night) this.group.add(this.fire.light); else this.group.remove(this.fire.light); }
  }
  killLamp(i) {
    const l = this.lamps[i];
    if (!l) return;
    l.on = false; l.bulb.material.emissiveIntensity = 0; l.cone.visible = false; l.light.intensity = 0;
  }

  _firepit(o) {
    const M = this.M;
    this.cyl(M.rust, o.x, 0, o.z, 0.34, 0.36, 0.75, 14, 1);
    for (let i = 0; i < 6; i++) this.rod(M.planks, [o.x + Math.cos(i) * 0.2, 0.6, o.z + Math.sin(i) * 0.2], [o.x - Math.cos(i * 2) * 0.15, 1.0, o.z - Math.sin(i * 2) * 0.15], 0.035);
    const light = new THREE.PointLight(0xff7a2a, 6, 14, 1.8);
    light.position.set(o.x, 1.4, o.z);
    this.fire = { x: o.x, y: 0.8, z: o.z, light };
    this.anim.push((t) => { light.intensity = (this.night ? 40 : 6) * (0.8 + 0.2 * noise2(t * 9, 1.3)); });
  }

  _tent(o) {
    const M = this.M, w = 5, d = 4, h = 2.3;
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(-w / 2 + 0.5, h * 0.55); s.lineTo(0, h); s.lineTo(w / 2 - 0.5, h * 0.55); s.lineTo(w / 2, 0); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    g.translate(o.x, 0, o.z - d / 2);
    this.add(M.canvas, g, 1.6);
    this.box(M.dark, o.x, 0, o.z + d / 2 + 0.02, 1.1, 1.7, 0.04, 0);
  }

  _flag(o) {
    this.rod(this.M.steel, [o.x, 0, o.z], [o.x, 7, o.z], 0.05);
    const g = new THREE.PlaneGeometry(2.2, 1.3, 20, 8);
    g.translate(1.1, 0, 0);
    const flag = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x6e1f18, roughness: 0.9, side: THREE.DoubleSide }));
    flag.position.set(o.x, 6.25, o.z);
    flag.castShadow = true;
    this.group.add(flag);
    const base = g.attributes.position.array.slice();
    this.flag = flag;
    this.anim.push((t, wind) => {
      const p = g.attributes.position, k = Math.min(1, Math.abs(wind) / 3);
      for (let i = 0; i < p.count; i++) {
        const x = base[i * 3], u = x / 2.2;
        p.setXYZ(i, x * (0.55 + 0.45 * k), base[i * 3 + 1] - (1 - k) * u * u * 0.9, Math.sin(x * 3.1 - t * (4 + 4 * k)) * 0.2 * u);
      }
      p.needsUpdate = true; g.computeVertexNormals();
      flag.rotation.y = wind < 0 ? Math.PI : 0;
    });
  }

  /* the sniper's own position: sandbags, rocks, an ammunition box */
  nest() {
    const y = 11.7;
    // the wall reaches the ground, so ducking really does put sand between you and them
    for (let r = -3; r < 4; r++) {
      for (let i = -7; i <= 7; i++) {
        const a = i * 0.155 + Math.abs(r % 2) * 0.078;
        const rad = 2.3;
        const h = y + 0.22 + r * 0.19 - (Math.abs(i) < 2 && r === 3 ? 0.09 : 0);
        this.bag(Math.sin(a) * rad * 1.1 + (this.R() - 0.5) * 0.05, h + (this.R() - 0.5) * 0.025, 0.1 - Math.cos(a) * rad * 0.9, -a + (this.R() - 0.5) * 0.2, 0.82);
      }
    }
    this.place('ammobox', 0.85, y + 0.0, -0.5, 0.7, 1.5);
    this.place('milcrate', -1.45, y - 0.05, -0.2, 1.2, 1.1);
    const R = rng(55);
    for (let i = 0; i < 34; i++) {
      const side = R() < 0.5 ? -1 : 1;
      const x = side * (4 + R() * 22), z = 3 - R() * 20;
      this.place(['boulderA', 'boulderB'][(R() * 2) | 0], x, groundY(x, z) - 0.45, z, R() * 6.3, 0.55 + R() * R() * 1.5);
    }
    for (let i = 0; i < 18; i++) {
      const x = (R() - 0.5) * 30, z = -6 - R() * 16;
      this.place(['boulderA', 'boulderB'][(R() * 2) | 0], x, groundY(x, z) - 0.35, z, R() * 6.3, 0.3 + R() * 0.7);
    }
  }

  /* a dry desert bush: three crossed cards with a drawn tangle of twigs */
  bush(x, y, z, s, cast) {
    if (!this.bushGeo) {
      const cards = [0, 1.05, 2.1].map((a) => new THREE.PlaneGeometry(1, 0.62).translate(0, 0.29, 0).rotateY(a));
      this.bushGeo = THREE.mergeGeometries(cards);
      // light every card as if it faced the sky, so the bush doesn't go black on one side
      const n = this.bushGeo.attributes.normal;
      for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
      const map = canvasTex(256, 160, (g, w, h) => {
        const R = rng(21);
        const twig = (x0, y0, ang, len, lw, depth) => {
          const x1 = x0 + Math.cos(ang) * len, y1 = y0 - Math.sin(ang) * len;
          g.strokeStyle = `rgb(${88 + R() * 70 | 0},${70 + R() * 55 | 0},${42 + R() * 30 | 0})`;
          g.lineWidth = lw; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
          if (depth > 0) for (let k = 0; k < 3; k++) twig(x0 + (x1 - x0) * (0.4 + R() * 0.6), y0 + (y1 - y0) * (0.4 + R() * 0.6), ang + (R() - 0.5) * 1.7, len * (0.5 + R() * 0.3), lw * 0.65, depth - 1);
          else for (let k = 0; k < 4; k++) { g.fillStyle = `rgb(${95 + R() * 60 | 0},${96 + R() * 50 | 0},${52 + R() * 30 | 0})`; g.beginPath(); g.ellipse(x1 + (R() - 0.5) * 11, y1 + (R() - 0.5) * 11, 2.6, 1.5, R() * 3, 0, 7); g.fill(); }
        };
        for (let i = 0; i < 13; i++) twig(w / 2 + (R() - 0.5) * 50, h - 2, 0.35 + (i / 12) * 2.44, 36 + R() * 30, 4.2, 3);
      });
      this.bushMat = new THREE.MeshStandardMaterial({ map, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1, color: 0xd8c8a4 });
      this.bushes = [[], []];
    }
    const q = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), this.R() * 6.3);
    this.bushes[cast ? 1 : 0].push(new THREE.Matrix4().compose(new V3(x, y, z), q, new V3(s, s * (0.75 + this.R() * 0.5), s)));
  }

  /* rocks, cliffs, scrub and pebbles */
  nature() {
    const R = rng(99), lite = this.lite;
    const inside = (x, z) => Math.abs(x) < 63 && z > -219 && z < -40;
    const spot = () => {
      for (;;) {
        const x = (R() - 0.5) * 360, z = 20 - R() * 420;
        if (!inside(x, z) && !(Math.abs(x) < 16 && z > -26)) return [x, z];
      }
    };
    for (let i = 0; i < (lite ? 110 : 220); i++) {
      const [x, z] = spot();
      const s = 0.4 + R() * R() * 3.2;
      this.place(['boulderA', 'boulderB'][(R() * 2) | 0], x, groundY(x, z) - 0.3 * s, z, R() * 6.3, s, { cast: Math.hypot(x, z + 130) < 130 });
    }
    // mesas around the horizon
    for (let i = 0; i < 26; i++) {
      const a = -Math.PI * 1.08 + (i / 25) * Math.PI * 1.16 + (R() - 0.5) * 0.1;
      const r = 330 + R() * 150;
      const x = Math.cos(a) * r, z = -90 + Math.sin(a) * r;
      const s = 2.6 + R() * 4;
      this.place('cliff', x, groundY(x, z) - 2.5, z, Math.atan2(-x, -90 - z) + (R() - 0.5) * 0.5, [s, s * (0.8 + R() * 0.8), s], { cast: false });
    }
    for (let i = 0; i < 5; i++) {
      const x = (i < 3 ? -1 : 1) * (95 + R() * 50), z = -60 - R() * 190;
      this.place('cliff', x, groundY(x, z) - 2, z, (x < 0 ? 1.57 : -1.57) + (R() - 0.5) * 0.6, 1.6 + R(), {});
    }
    for (let i = 0; i < (lite ? 500 : 1100); i++) {
      const [x, z] = spot();
      this.bush(x, groundY(x, z) - 0.06, z, 0.7 + R() * R() * 2.2, i < 150);
    }
    // scrub along the walls and the foot of buildings
    for (let i = 0; i < (lite ? 60 : 150); i++) {
      const side = R();
      const x = side < 0.35 ? -58 + R() * 2 : side < 0.7 ? 56 + R() * 2 : (R() - 0.5) * 110;
      const z = side < 0.7 ? -66 - R() * 145 : (R() < 0.5 ? -64 - R() * 1.5 : -213 + R() * 3);
      this.bush(x, -0.05, z, 0.5 + R() * 1.0, false);
    }
    for (let i = 0; i < 70; i++) {
      const x = (R() < 0.5 ? -1 : 1) * (5 + R() * 52), z = -42 - R() * 170;
      this.place('boulderA', x, -0.04, z, R() * 6.3, 0.06 + R() * 0.12, { cast: false });
    }
    for (let i = 0; i < 6; i++) { const [x, z] = [(R() - 0.5) * 100, -42 - R() * 14]; this.place('log', x, 0.05, z, R() * 6.3, 1, {}); }
  }

  update(t, wind) { for (const f of this.anim) f(t, wind); }
}

/* load every file the world and the viewmodel need */
export async function loadWorldAssets(base, renderer, onStep) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const tl = new THREE.TextureLoader();
  const gl = new THREE.GLTFLoader();
  gl.setMeshoptDecoder(THREE.MeshoptDecoder);
  const TEX = ['sand', 'dry', 'rocks', 'beige', 'plaster', 'concrete', 'iron', 'rust', 'planks', 'cliffface', 'road'];
  const MODELS = ['rifle', 'boulderA', 'boulderB', 'cliff', 'barrelRed', 'barrel', 'crate', 'milcrate', 'bigcrate', 'barrier', 'car', 'tyre', 'jerrycan', 'ammobox', 'log'];
  const total = MODELS.length + TEX.length; let done = 0;
  const tick = () => onStep(++done / total);
  const tex = {}, models = {};
  const load = async (url, srgb) => {
    const t = await tl.loadAsync(url);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
    return t;
  };
  await Promise.all([
    ...TEX.map(async (n) => {
      const [diff, nor, arm] = await Promise.all([load(`${base}tex/${n}_diff.webp`, true), load(`${base}tex/${n}_nor.webp`), load(`${base}tex/${n}_arm.webp`)]);
      tex[n] = { diff, nor, arm };
      tick();
    }),
    ...MODELS.map(async (n) => {
      const g = await gl.loadAsync(`${base}models/${n}.glb`);
      g.scene.updateMatrixWorld(true);
      const parts = [], box = new THREE.Box3().setFromObject(g.scene);
      // stand every model on its base, centred
      const c = box.getCenter(new V3());
      const lift = new THREE.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z);
      g.scene.traverse((o) => {
        if (!o.isMesh) return;
        const mats = o.material;
        for (const k of ['map', 'normalMap', 'roughnessMap']) if (mats[k]) mats[k].anisotropy = aniso;
        parts.push({ geometry: o.geometry, material: mats, matrix: new THREE.Matrix4().multiplyMatrices(lift, o.matrixWorld) });
      });
      models[n] = { parts, scene: g.scene, size: box.getSize(new V3()) };
      tick();
    }),
  ]);
  return { tex, models };
}
