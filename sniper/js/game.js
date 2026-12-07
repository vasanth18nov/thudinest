/* One Breath: your eyes and hands. Input, the rifle, the scope, the bullet camera, the HUD and the menus. */
import * as THREE from '../vendor/three.js';
import { Game, MISSIONS, ENDLESS, UPGRADES, EYE, bodyOf, layout, lineOfSight } from './sim.js?v=1';
import { World, loadWorldAssets, makeMaterials } from './world.js?v=1';
import { People, loadPeople } from './actors.js?v=1';
import { FX, fxTextures } from './fx.js?v=1';
import { Lens, SKIES, loadSky, makeSkyDome } from './post.js?v=1';
import { Sound } from './audio.js?v=1';

const $ = (id) => document.getElementById(id);
const V3 = THREE.Vector3;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug');
const TOUCH = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || params.has('touch');
const LITE = TOUCH || (navigator.deviceMemory && navigator.deviceMemory <= 4) || params.has('lite');
const ASSETS = new URL('../assets/', import.meta.url).href;
if (TOUCH) document.body.classList.add('touch');

/* ---------------- saved progress ---------------- */
const KEY = 'onebreath.v1';
const save = Object.assign({ cash: 0, up: {}, stars: {}, best: {}, wave: 0, sens: 1, cine: true, sound: true }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })());
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };

/* ---------------- renderer ---------------- */
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.toneMapping = THREE.NoToneMapping;
renderer.autoClear = false;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false; // redrawn every other frame in render()
// render about 1.3 million pixels (0.8 million on phones), then adapt to what the machine manages
const ratioFor = () => clamp(Math.sqrt((LITE ? 0.85e6 : 1.4e6) / (innerWidth * innerHeight)), 0.7, Math.min(devicePixelRatio || 1, 1.75));
let pixelRatio = ratioFor(), ratioScale = 1;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.12, 2400);
camera.rotation.order = 'YXZ';
const gunScene = new THREE.Scene();
const gunCam = new THREE.PerspectiveCamera(48, 1, 0.01, 10);
const lens = new Lens(renderer, LITE);
const sound = new Sound(new URL('../sfx/', import.meta.url).href);
sound.setMuted(!save.sound);

const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(LITE ? 2048 : 3072);
Object.assign(sun.shadow.camera, { left: -105, right: 105, top: 105, bottom: -105, near: 1, far: 520 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06; sun.shadow.radius = 2;
sun.target.position.set(0, 0, -112);
const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.3);
scene.add(sun, sun.target, hemi);
const skyDome = makeSkyDome();
scene.add(skyDome);
const gunSun = new THREE.DirectionalLight(0xffffff, 3);
const gunHemi = new THREE.HemisphereLight(0xffffff, 0x554433, 0.6);
gunScene.add(gunSun, gunHemi);

let A, K, M, world, people, fx, fxT;
const skyCache = {};
let sky = SKIES.dusk, skyName = null;
const sunDir = new V3(0, 1, 0);
let skyRot = 0;

async function setSky(name) {
  const S = await loadSky(ASSETS, name, renderer, skyCache);
  sky = SKIES[name]; skyName = name;
  const want = Math.atan2(sky.sunAz[1], sky.sunAz[0]), have = Math.atan2(S.sunRaw.z, S.sunRaw.x);
  skyRot = have - want;
  const el = Math.max(sky.minEl, Math.asin(clamp(S.sunRaw.y, -1, 1)));
  sunDir.set(Math.cos(want) * Math.cos(el), Math.sin(el), Math.sin(want) * Math.cos(el));
  sun.position.copy(sun.target.position).addScaledVector(sunDir, 260);
  sun.color.set(sky.sunColor); sun.intensity = sky.sun;
  hemi.color.set(sky.hemi[0]); hemi.groundColor.set(sky.hemi[1]); hemi.intensity = sky.hemi[2];
  scene.environment = S.env; scene.environmentIntensity = sky.env;
  scene.environmentRotation.set(0, skyRot, 0);
  scene.fog = new THREE.FogExp2(sky.fog, sky.density);
  const u = skyDome.material.uniforms;
  u.map.value = S.jpg; u.rot.value = skyRot; u.exposure.value = sky.exposure; u.gain.value = sky.sky;
  u.sunDir.value.copy(sunDir); u.fogCol.value.set(sky.fog);
  u.sunCol.value.set(sky.sunColor).multiplyScalar(name === 'night' ? 0 : 1);
  gunScene.environment = S.env; gunScene.environmentIntensity = sky.env * 1.1;
  gunSun.color.set(sky.sunColor); gunSun.intensity = sky.sun * 0.8;
  gunHemi.color.set(sky.hemi[0]); gunHemi.intensity = name === 'night' ? 0.5 : 0.7;
  const f = lens.final.uniforms;
  f.exposure.value = sky.exposure; f.grade.value.set(...sky.grade); f.sat.value = sky.sat;
  fx.setAtmosphere(new THREE.Color(sky.fog), sky.density, new THREE.Color(...sky.particle));
}

/* ---------------- the rifle in your hands ---------------- */
const gun = { root: new THREE.Group(), kick: 0, boltT: 9, boltDur: 1, reloadT: 9, reloadDur: 1, flashT: 0, swayX: 0, swayY: 0 };
const casings = [];
function buildGun() {
  const model = A.models.rifle.scene.clone(true);
  model.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.set(0xa8a29a); o.material.envMapIntensity = 0.9; } });
  const box = new THREE.Box3().setFromObject(model), c = box.getCenter(new V3());
  const holder = new THREE.Group();
  holder.add(model);
  holder.updateMatrixWorld(true);
  // the bolt turns and slides about the bore
  const bolts = [];
  model.traverse((o) => { if (/bolt_[ab]/.test(o.name) && !/bolt_[ab]/.test(o.parent?.name || '')) bolts.push(o); });
  const pivot = new THREE.Group();
  pivot.position.set(-0.237, 0.0507, 0);
  holder.add(pivot); pivot.updateMatrixWorld(true);
  for (const b of bolts) pivot.attach(b);
  gun.pivot = pivot; gun.pivotX = pivot.position.x;
  // grip at the origin, muzzle toward -z
  holder.position.set(-c.x, -box.min.y, -c.z);
  const turn = new THREE.Group(); turn.add(holder); turn.rotation.y = Math.PI / 2;
  turn.position.set(0, -0.08, -0.33);
  gun.root.add(turn);
  gun.muzzle = new V3(0, 0.07, -0.97);
  gun.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxT.flash, color: new THREE.Color(10, 6, 2.4), blending: THREE.AdditiveBlending, depthWrite: false }));
  gun.flash.position.copy(gun.muzzle); gun.flash.visible = false;
  gun.light = new THREE.PointLight(0xffa24a, 0, 3, 1);
  gun.light.position.copy(gun.muzzle);
  gun.root.add(gun.flash, gun.light);
  gunScene.add(gun.root);
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a15a, roughness: 0.28, metalness: 1 });
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.054, 10), brass);
    m.visible = false; gunScene.add(m); casings.push({ m, v: new V3(), t: 9 });
  }
}
let casingI = 0;
function ejectCasing() {
  const c = casings[casingI++ % casings.length];
  c.m.position.copy(gun.root.position).add(new V3(0.02, 0.09, -0.02));
  c.v.set(0.7 + Math.random() * 0.3, 0.7 + Math.random() * 0.3, 0.1); c.t = 0; c.m.visible = true;
}

/* the bullet seen by the slow-motion camera */
const slug = new THREE.Group();
{
  const copper = new THREE.MeshStandardMaterial({ color: 0xc27a45, roughness: 0.25, metalness: 1 });
  const pts = [[0, -0.6], [0.2, -0.6], [0.24, -0.5], [0.25, 0.1], [0.23, 0.28], [0.18, 0.46], [0.1, 0.62], [0, 0.72]].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), copper);
  body.rotation.x = Math.PI / 2;
  slug.add(body);
  for (let i = 0; i < 2; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34 + i * 0.16, 0.006, 4, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.1 - i * 0.04, depthWrite: false }));
    ring.position.z = -0.1 - i * 0.65;
    slug.add(ring);
  }
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.018, 6, 24), new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.5, metalness: 0.8 }));
  band.position.z = -0.22;
  slug.add(band);
  const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.0, 9, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xcfd8e0, transparent: true, opacity: 0.12, depthWrite: false }));
  trail.rotation.x = Math.PI / 2; trail.position.z = -5;
  slug.add(trail);
  slug.scale.setScalar(0.1);
  slug.visible = false;
  scene.add(slug);
}

/* ---------------- state ---------------- */
let mode = 'loading'; // loading, menu, play, pause, perk, end, result
let game = null, mission = MISSIONS[0], missionIndex = 0;
const view = {
  yaw: 0, pitch: -0.13, scoped: false, scope: 0, zoom: 6, zoomNow: 6, breath: false, lung: 1, winded: 0, duck: 0, duckKey: false,
  recoil: 0, recoilV: 0, shake: 0, damage: 0, flash: 0, thermal: false, swayX: 0, swayY: 0, t: 0, heartT: 0, endT: 0, lastCine: -99, hitDir: 0, hitDirT: 0, focus: 0,
};
let cine = null;
const spotted = new Map();
const marks = new Map();
const baseFov = () => (camera.aspect >= 1 ? 58 : Math.min(84, 58 / Math.pow(camera.aspect, 0.5)));
const maxZoom = () => [8, 12, 16][save.up.optic || 0];
const MINZOOM = 4;

function resize() {
  const w = innerWidth, h = innerHeight;
  pixelRatio = ratioFor() * ratioScale;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(w, h, false);
  lens.setSize(Math.floor(w * pixelRatio), Math.floor(h * pixelRatio));
  camera.aspect = w / h; camera.updateProjectionMatrix();
  gunCam.aspect = w / h; gunCam.updateProjectionMatrix();
  const rc = $('reticle'), d = Math.min(devicePixelRatio || 1, 2);
  rc.width = w * d; rc.height = h * d;
}
addEventListener('resize', resize);

/* ---------------- a run ---------------- */
function newGame(m, opts = {}) {
  game = new Game(m, { upgrades: opts.demo ? {} : save.up, seed: opts.seed });
  mission = m;
  people.clear(); fx.clear(); spotted.clear();
  for (const e of marks.values()) e.remove();
  marks.clear();
  for (const g of world.barrels.values()) g.visible = true;
  world.setNight(m.sky === 'night');
  fx.addFire({ x: world.fire.x, y: world.fire.y, z: world.fire.z });
  view.thermal = !!m.thermal; people.setThermal(false);
  for (const e of game.drain()) if (e.type === 'spawn') people.add(e.actor); else handle(e);
  if (opts.demo) { game.demo = true; }
}

async function startMission(i) {
  missionIndex = i;
  const m = i < 0 ? ENDLESS : MISSIONS[i];
  show(null);
  mode = 'loading';
  $('loading').classList.remove('hidden');
  $('loadStep').textContent = `${m.name} · ${m.place}`;
  $('loadBar').style.transform = 'scaleX(0.4)';
  await setSky(m.sky);
  sound.ambient(m.sky); sound.siren(false); sound.muffle(false);
  newGame(m);
  Object.assign(view, { yaw: 0, pitch: -0.13, scoped: false, scope: 0, zoom: 6, breath: false, lung: 1, winded: 0, duckKey: false, duck: 0, damage: 0, recoil: 0, recoilV: 0, shake: 0, endT: 0, lastCine: -99 });
  gun.boltT = 9; gun.reloadT = 9;
  endCine();
  $('loadBar').style.transform = 'scaleX(1)';
  $('loading').classList.add('hidden');
  mode = 'play';
  $('hud').classList.remove('hidden');
  $('touch').classList.toggle('hidden', !TOUCH);
  $('bThermal').classList.toggle('hidden', !m.thermal);
  $('goal').textContent = m.goal;
  $('pop').innerHTML = '';
  $('mult').textContent = '';
  hudCache = {};
  message(m.endless ? 'Hold the ridge' : m.name, false, 2.2);
  if (m.thermal) hint('Thermal optic fitted: scope in to see heat, T switches it', 6);
  lockPointer();
}

function toMenu() {
  mode = 'menu';
  endCine();
  $('hud').classList.add('hidden'); $('touch').classList.add('hidden');
  unlockPointer();
  sound.siren(false); sound.muffle(false);
  show('menu');
  refreshMenu();
  if (!game || !game.demo) {
    setSky('dusk').then(() => { if (mode === 'menu') { sound.ambient('dusk'); newGame(MISSIONS[0], { demo: true, seed: 3 }); } });
  }
}

/* ---------------- screens ---------------- */
const SCREENS = ['menu', 'contracts', 'brief', 'armory', 'help', 'pause', 'perks', 'result'];
function show(id) { for (const s of SCREENS) $(s).classList.toggle('hidden', s !== id); if (id) $(id).scrollTop = 0; }
const starText = (n) => '★'.repeat(n) + `<i>${'★'.repeat(3 - n)}</i>`;
const unlocked = (i) => i === 0 || (save.stars[MISSIONS[i - 1].id] || 0) > 0;
const nextMission = () => { const i = MISSIONS.findIndex((m) => !(save.stars[m.id] > 0)); return i < 0 ? 0 : i; };

function refreshMenu() {
  const total = MISSIONS.reduce((s, m) => s + (save.stars[m.id] || 0), 0);
  $('mPlaySub').textContent = `★ ${total} / ${MISSIONS.length * 3}`;
  $('mEndlessSub').textContent = save.wave ? `best wave ${save.wave} · ${(save.best.laststand || 0).toLocaleString()}` : 'endless waves';
  $('mCash').textContent = `$ ${save.cash.toLocaleString()}`;
}
function showContracts() {
  $('missionList').innerHTML = MISSIONS.map((m, i) => `<button class="card" data-m="${i}" ${unlocked(i) ? '' : 'disabled'}>
    <em>${i + 1 < 10 ? '0' : ''}${i + 1} · ${m.sky === 'night' ? 'Night' : m.sky === 'day' ? 'Day' : 'Golden hour'}</em><b>${m.name}</b>
    <span>${unlocked(i) ? m.goal : `Finish “${MISSIONS[i - 1].name}” to unlock`}</span>
    <div class="stars">${starText(save.stars[m.id] || 0)}</div>${save.best[m.id] ? `<span>Best ${save.best[m.id].toLocaleString()}</span>` : ''}</button>`).join('');
  show('contracts');
}
let briefIndex = 0;
function showBrief(i) {
  briefIndex = i;
  const m = i < 0 ? ENDLESS : MISSIONS[i];
  $('bPlace').textContent = m.place;
  $('bName').textContent = m.name;
  $('bText').textContent = m.brief;
  $('bGoal').textContent = m.goal;
  $('bStars').innerHTML = m.stars.map(([t]) => `<li>${t}</li>`).join('');
  $('bBack').dataset.go = i < 0 ? 'menu' : 'contracts';
  show('brief');
}
function showArmory() {
  $('aCash').textContent = `$ ${save.cash.toLocaleString()}`;
  $('upList').innerHTML = UPGRADES.map((u) => {
    const lv = save.up[u.id] || 0, max = u.cost.length, cost = u.cost[lv];
    return `<div class="card"><b>${u.name}</b><span>${u.desc}</span><div class="pips">${u.cost.map((_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div>
      <button class="buy" data-up="${u.id}" ${lv >= max || save.cash < cost ? 'disabled' : ''}>${lv >= max ? 'Fitted' : `$ ${cost.toLocaleString()}`}</button></div>`;
  }).join('');
  show('armory');
}
function showHelp() {
  const keys = TOUCH
    ? [['Drag', 'aim'], ['SCOPE', 'look through the optic'], ['Slider', 'zoom'], ['HOLD BREATH', 'steady the sights'], ['FIRE', 'shoot'], ['DUCK', 'get behind the sandbags when they fire at you']]
    : [['Mouse', 'aim'], ['Right click / Space', 'scope in and out'], ['Wheel', 'zoom'], ['Shift', 'hold your breath'], ['Left click', 'fire'], ['C or S (hold)', 'duck behind the sandbags'], ['R', 'reload'], ['T', 'thermal (night)'], ['M', 'sound on or off'], ['Esc / P', 'pause']];
  $('keys').innerHTML = keys.map(([k, v]) => `<b>${k}</b><span>${v}</span>`).join('') + '<b>Mil dots</b><span>each dot below centre is extra drop: use them past 150 m</span>';
  $('sSens').value = save.sens;
  setToggle('sCine', save.cine); setToggle('sSound', save.sound);
  show('help');
}
function setToggle(id, on) { $(id).textContent = on ? 'ON' : 'OFF'; $(id).classList.toggle('on', on); }

function showResult(win, e) {
  mode = 'result';
  unlockPointer();
  sound.siren(false); sound.muffle(false);
  $('hud').classList.add('hidden'); $('touch').classList.add('hidden');
  const m = mission;
  const tally = [];
  let score = game.score, cash = 0, stars = 0, record = false;
  if (m.endless) {
    cash = Math.round(score / 8);
    record = score > (save.best.laststand || 0);
    save.best.laststand = Math.max(save.best.laststand || 0, score);
    save.wave = Math.max(save.wave, game.wave);
    $('rKicker').textContent = record ? 'New record' : 'Last Stand';
    $('rTitle').textContent = `Wave ${game.wave}`;
    $('rTitle').className = 'fail';
    $('rWhy').textContent = e.reason;
    tally.push(['Kills', game.stats.kills], ['Headshots', game.stats.headshots], ['Longest shot', `${game.stats.longest} m`]);
    $('rStars').innerHTML = ''; $('rGoals').classList.add('hidden');
  } else if (win) {
    stars = e.stars.filter((s) => s.ok).length;
    record = score > (save.best[m.id] || 0);
    cash = Math.round(score / 5) + stars * 100;
    save.stars[m.id] = Math.max(save.stars[m.id] || 0, stars);
    save.best[m.id] = Math.max(save.best[m.id] || 0, score);
    $('rKicker').textContent = record ? 'New best' : m.name;
    $('rTitle').textContent = 'Contract complete';
    $('rTitle').className = 'win';
    $('rWhy').textContent = '';
    $('rStars').innerHTML = [0, 1, 2].map((i) => `<i class="${i < stars ? 'on' : ''}" style="animation-delay:${0.25 + i * 0.3}s">★</i>`).join('');
    $('rGoals').classList.remove('hidden');
    $('rGoalList').innerHTML = e.stars.map((s) => `<li class="${s.ok ? 'ok' : ''}">${s.text}</li>`).join('');
    for (const [k, v] of e.bonus) tally.push([k, `+${v.toLocaleString()}`]);
    tally.push(['Longest shot', `${game.stats.longest} m`]);
  } else {
    $('rKicker').textContent = m.name;
    $('rTitle').textContent = 'Contract failed';
    $('rTitle').className = 'fail';
    $('rWhy').textContent = e.reason;
    cash = Math.round(score / 20);
    $('rStars').innerHTML = ''; $('rGoals').classList.add('hidden');
  }
  save.cash += cash;
  persist();
  $('rTally').innerHTML = tally.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')
    + `<div class="total"><span>Score</span><b id="rScore">0</b></div><div><span>Earned</span><b>$ ${cash.toLocaleString()}</b></div>`;
  const t0 = performance.now();
  const count = () => { const u = clamp((performance.now() - t0) / 900, 0, 1); const el = $('rScore'); if (el) el.textContent = Math.round(score * (1 - Math.pow(1 - u, 3))).toLocaleString(); if (u < 1) requestAnimationFrame(count); };
  count();
  const hasNext = !m.endless && missionIndex < MISSIONS.length - 1 && unlocked(missionIndex + 1);
  $('rNext').classList.toggle('hidden', !(win && hasNext));
  $('rRetry').classList.toggle('primary', !(win && hasNext));
  // reasons to go again: stars still to win, an upgrade now within reach
  $('rRetry').textContent = !m.endless && win && stars < 3 ? `Retry for ${'★'.repeat(3)}` : m.endless ? `Beat wave ${save.wave}` : 'Retry';
  const can = UPGRADES.filter((u) => save.cash >= (u.cost[save.up[u.id] || 0] ?? Infinity));
  const next = UPGRADES.map((u) => [u.name, (u.cost[save.up[u.id] || 0] ?? Infinity) - save.cash]).filter(([, d]) => d > 0 && d < Infinity).sort((a, b) => a[1] - b[1])[0];
  $('rArmory').classList.toggle('glow', can.length > 0);
  $('rShop').textContent = can.length ? `You can afford ${can[can.length - 1].name}` : next ? `$ ${next[1].toLocaleString()} more for ${next[0]}` : '';
  show('result');
}

function showPerks(e) {
  mode = 'perk';
  unlockPointer();
  $('perkKicker').textContent = `Wave ${e.n} cleared · +${e.bonus.toLocaleString()}`;
  $('perkList').innerHTML = e.perks.map((p) => `<button class="card" data-perk="${p.id}"><em>${game.perks[p.id] ? `Level ${game.perks[p.id] + 1}` : 'Perk'}</em><b>${p.name}</b><span>${p.desc}</span></button>`).join('');
  show('perks');
}

function pause() {
  if (mode !== 'play') return;
  mode = 'pause';
  view.breath = false; view.duckKey = false;
  unlockPointer();
  $('pauseGoal').textContent = mission.goal;
  show('pause');
}
function resume() { if (mode !== 'pause') return; show(null); mode = 'play'; lockPointer(); }

document.addEventListener('click', (ev) => {
  const t = ev.target.closest('button');
  if (!t) return;
  sound.unlock();
  if (t.dataset.go) { if (t.dataset.go === 'contracts') showContracts(); else { show(t.dataset.go); refreshMenu(); } }
  if (t.dataset.m !== undefined) showBrief(+t.dataset.m);
  if (t.dataset.perk) { show(null); mode = 'play'; game.takePerk(t.dataset.perk); lockPointer(); }
  if (t.dataset.up) {
    const u = UPGRADES.find((x) => x.id === t.dataset.up), lv = save.up[u.id] || 0;
    if (lv < u.cost.length && save.cash >= u.cost[lv]) { save.cash -= u.cost[lv]; save.up[u.id] = lv + 1; persist(); sound.play('boltFast', { gain: 0.8, dry: true }); showArmory(); }
  }
  const act = {
    mPlay: showContracts, mEndless: () => showBrief(-1), mArmory: showArmory, mHelp: showHelp,
    bGo: () => startMission(briefIndex),
    sCine: () => { save.cine = !save.cine; setToggle('sCine', save.cine); persist(); },
    sSound: () => { save.sound = !save.sound; setToggle('sSound', save.sound); sound.setMuted(!save.sound); persist(); },
    pResume: resume, pRetry: () => startMission(missionIndex), pQuit: toMenu,
    rMenu: toMenu, rRetry: () => startMission(missionIndex), rNext: () => showBrief(missionIndex + 1), rArmory: () => { toMenu(); showArmory(); },
    bPause: pause, bMute: () => { save.sound = !save.sound; sound.setMuted(!save.sound); persist(); message(save.sound ? 'Sound on' : 'Sound off', false, 0.8); },
  }[t.id];
  if (act) act();
});
$('sSens').addEventListener('input', (e) => { save.sens = +e.target.value; persist(); });

/* ---------------- input ---------------- */
const locked = () => document.pointerLockElement === canvas;
function lockPointer() { if (!TOUCH && !DEBUG && canvas.requestPointerLock) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* not allowed: drag to aim */ } } }
function unlockPointer() { if (locked()) document.exitPointerLock(); }
let hadLock = false, lockTried = false;
// true while a click should grab the mouse rather than shoot
const wantsLock = () => !TOUCH && !DEBUG && !!canvas.requestPointerLock && !locked() && (hadLock || !lockTried);
document.addEventListener('pointerlockchange', () => {
  if (locked()) hadLock = true;
  else if (hadLock && mode === 'play') pause();
});

function look(dx, dy) {
  const k = 0.0021 * save.sens * (camera.fov / baseFov());
  view.yaw = clamp(view.yaw - dx * k, -0.95, 0.95);
  view.pitch = clamp(view.pitch - dy * k, -0.42, 0.22);
  view.lagX = clamp((view.lagX || 0) + dx * 0.00018, -0.05, 0.05);
  view.lagY = clamp((view.lagY || 0) + dy * 0.00018, -0.05, 0.05);
}
function setScope(on) {
  if (mode !== 'play' || cine) return;
  if (on && view.duckKey) return;
  view.scoped = on;
  $('bScope').classList.toggle('held', on);
  $('zoomer').classList.toggle('hidden', !on || !TOUCH);
}
function zoomBy(f) { view.zoom = clamp(view.zoom * f, MINZOOM, maxZoom()); }
function fire() {
  if (mode !== 'play') return;
  if (cine) { skipCine(); return; }
  if (view.duck > 0.3) return;
  const dir = camera.getWorldDirection(new V3());
  if (!game.canFire()) {
    if (game.mag <= 0) { if (!game.reload()) message('No ammunition', true, 1); }
    return;
  }
  const d = { x: dir.x, y: dir.y, z: dir.z };
  const pred = game.predict(EYE, d);
  const b = game.fire(EYE, d);
  if (b) maybeCine(b, pred);
}

addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.code;
  if (mode === 'pause' && (k === 'Escape' || k === 'KeyP')) { resume(); return; }
  if (mode !== 'play') return;
  if (k === 'Space') { e.preventDefault(); if (cine) skipCine(); else setScope(!view.scoped); }
  else if (k === 'ShiftLeft' || k === 'ShiftRight') view.breath = true;
  else if (k === 'KeyC' || k === 'KeyS' || k === 'ControlLeft') { view.duckKey = true; setScope(false); }
  else if (k === 'KeyR') game.reload();
  else if (k === 'KeyT' && mission.thermal) { view.thermal = !view.thermal; sound.play('radio', { gain: 0.5, dry: true }); }
  else if (k === 'KeyF' || k === 'Enter') fire();
  else if (k === 'KeyM') $('bMute').click();
  else if (k === 'Escape' || k === 'KeyP') pause();
  else if (k === 'Equal' || k === 'KeyE') zoomBy(1.25);
  else if (k === 'Minus' || k === 'KeyQ') zoomBy(0.8);
  else if (k.startsWith('Arrow')) { e.preventDefault(); look(k === 'ArrowLeft' ? -14 : k === 'ArrowRight' ? 14 : 0, k === 'ArrowUp' ? -14 : k === 'ArrowDown' ? 14 : 0); }
});
addEventListener('keyup', (e) => {
  const k = e.code;
  if (k === 'ShiftLeft' || k === 'ShiftRight') view.breath = false;
  if (k === 'KeyC' || k === 'KeyS' || k === 'ControlLeft') view.duckKey = false;
});
addEventListener('blur', () => { view.breath = false; view.duckKey = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('wheel', (e) => { if (mode === 'play') { if (view.scoped) zoomBy(Math.exp(-e.deltaY * 0.0016)); else if (e.deltaY < 0) setScope(true); } }, { passive: true });

const drags = new Map();
canvas.addEventListener('pointerdown', (e) => {
  sound.unlock();
  if (mode !== 'play') return;
  if (cine) { skipCine(); return; }
  if (e.pointerType === 'mouse') {
    if (e.button === 2) { setScope(!view.scoped); return; }
    if (e.button !== 0) return;
    if (locked()) { fire(); return; }
    if (wantsLock()) { lockTried = true; lockPointer(); return; }
    lockPointer();
  }
  drags.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() });
  try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
});
addEventListener('pointermove', (e) => {
  if (mode !== 'play') return;
  if (e.pointerType === 'mouse' && locked()) { look(e.movementX, e.movementY); return; }
  const d = drags.get(e.pointerId);
  if (!d) return;
  look((e.clientX - d.x) * (TOUCH ? 1.5 : 1), (e.clientY - d.y) * (TOUCH ? 1.5 : 1));
  d.x = e.clientX; d.y = e.clientY;
});
const drop = (e) => {
  const d = drags.get(e.pointerId);
  drags.delete(e.pointerId);
  // a desktop click without pointer lock still shoots
  if (d && e.pointerType === 'mouse' && !locked() && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 5 && mode === 'play') fire();
};
addEventListener('pointerup', drop);
addEventListener('pointercancel', drop);
// a second button pressed while one is held sends no pointerdown, only mousedown
addEventListener('mousedown', (e) => {
  if (mode !== 'play' || cine || !locked()) return;
  if (e.button === 2 && (e.buttons & 1)) setScope(!view.scoped);
  else if (e.button === 0 && (e.buttons & 2)) fire();
});

function touchButton(id, down, up) {
  const el = $(id);
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sound.unlock(); el.setPointerCapture?.(e.pointerId); down(el, e); });
  const end = () => up && up(el);
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
{
  // the fire thumb can also drag, to follow a moving man
  let last = null;
  const el = $('bFire');
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); sound.unlock(); el.setPointerCapture?.(e.pointerId); last = { x: e.clientX, y: e.clientY, moved: 0 }; fire(); });
  el.addEventListener('pointermove', (e) => { if (!last) return; look((e.clientX - last.x) * 0.9, (e.clientY - last.y) * 0.9); last.x = e.clientX; last.y = e.clientY; });
  el.addEventListener('pointerup', () => { last = null; });
}
touchButton('bScope', () => setScope(!view.scoped));
touchButton('bBreath', (el) => { view.breath = true; el.classList.add('held'); }, (el) => { view.breath = false; el.classList.remove('held'); });
touchButton('bDuck', (el) => { view.duckKey = true; el.classList.add('held'); setScope(false); }, (el) => { view.duckKey = false; el.classList.remove('held'); });
touchButton('bReload', () => game.reload());
touchButton('bThermal', () => { view.thermal = !view.thermal; });
{
  const z = $('zoomer');
  const set = (e) => { const r = z.getBoundingClientRect(); const u = clamp(1 - (e.clientY - r.top) / r.height, 0, 1); view.zoom = MINZOOM * Math.pow(maxZoom() / MINZOOM, u); };
  z.addEventListener('pointerdown', (e) => { z.setPointerCapture(e.pointerId); set(e); });
  z.addEventListener('pointermove', (e) => { if (z.hasPointerCapture(e.pointerId)) set(e); });
}

/* ---------------- slow-motion bullet camera ---------------- */
function maybeCine(b, pred) {
  if (!save.cine || !pred.point || pred.time < 0.085 || view.holdCine) return;
  const kills = pred.kills.filter((k) => k.lethal && k.actor.kind !== 'civ');
  const need = mission.target ? game.actors.filter((a) => a.alive && a.kind === 'officer') : game.hostiles();
  const last = !mission.endless && kills.length > 0 && need.every((a) => kills.some((k) => k.actor === a));
  const nearBarrel = pred.barrel ? game.hostiles().filter((a) => Math.hypot(a.x - pred.barrel.x, a.z - pred.barrel.z) < 5).length : 0;
  const since = view.t - view.lastCine;
  const fine = kills.length && kills[0].zone === 'head' && kills[0].dist > 90 && since > 16 && Math.random() < 0.5;
  if (!(last || kills.length >= 2 || (nearBarrel >= 2 && since > 8) || fine)) return;
  view.lastCine = view.t;
  const dir = new V3(b.v.x, b.v.y, b.v.z).normalize();
  cine = { b, pred, dir, phase: 'fly', t: 0, rate: pred.time / (1.25 + Math.min(0.9, pred.time * 2.4)), side: pred.point.x > 0 ? -1 : 1, after: 0, from: new V3(EYE.x, EYE.y, EYE.z), to: new V3(pred.point.x, pred.point.y, pred.point.z) };
  slug.visible = true;
  $('pop').innerHTML = ''; $('msg').classList.remove('show'); msgTimer = 0;
  $('msg').classList.add('hidden'); $('hud').classList.add('cine');
  $('cinebars').classList.add('on');
  $('live').classList.add('hidden'); $('skip').classList.remove('hidden'); $('touch').classList.add('hidden');
  $('marks').classList.add('hidden');
  sound.muffle(true);
}
function skipCine() {
  if (!cine) return;
  cine.skip = true;
}
function endCine() {
  cine = null;
  slug.visible = false;
  $('msg').classList.remove('hidden'); $('hud').classList.remove('cine');
  $('cinebars').classList.remove('on');
  $('live').classList.remove('hidden'); $('skip').classList.add('hidden'); $('touch').classList.toggle('hidden', !TOUCH);
  $('marks').classList.remove('hidden');
  sound.muffle(false);
}
function cineCamera(dt) {
  const c = cine, b = c.b;
  c.t += dt;
  const flying = game.bullets.includes(b) && c.from.distanceTo(new V3(b.p.x, b.p.y, b.p.z)) < c.from.distanceTo(c.to) + 0.15;
  if (c.phase === 'fly' && !flying) { c.phase = 'after'; c.after = 0; slug.visible = false; }
  const total = c.from.distanceTo(c.to);
  const side = new V3().crossVectors(c.dir, new V3(0, 1, 0)).normalize().multiplyScalar(c.side);
  if (c.phase === 'fly') {
    const at = new V3(b.p.x, b.p.y, b.p.z);
    const u = clamp(c.from.distanceTo(at) / total, 0, 1);
    slug.position.copy(at);
    slug.lookAt(at.clone().add(new V3(b.v.x, b.v.y, b.v.z)));
    slug.children[0].rotation.z += dt * 24;
    // start tight behind the round, swing round to its side as it arrives
    const w = clamp((u - 0.6) / 0.35, 0, 1), s = w * w * (3 - 2 * w);
    const cam = at.clone().addScaledVector(c.dir, lerp(-0.16 - 0.12 * Math.sin(u * 4), -1.5, s)).addScaledVector(side, lerp(0.34 - 0.1 * u, 1.5, s));
    cam.y += lerp(0.07, 0.45, s);
    cam.y = Math.max(0.25, cam.y);
    camera.position.copy(cam);
    camera.lookAt(at.clone().addScaledVector(c.dir, lerp(0.2, 1.2, s)));
    camera.fov = 46;
    c.camAt = cam.clone();
  } else {
    c.after += dt;
    // an angle with nothing in the way: no posts or walls between the lens and the fall
    if (!c.watch) {
      const low = { x: c.to.x, y: Math.max(0.3, c.to.y - 1.1), z: c.to.z };
      let best = -1;
      for (const [s, back, up] of [[3.2, -2.6, 0.7], [-3.2, -2.6, 0.7], [2.2, -3.6, 1.8], [-2.2, -3.6, 1.8], [0.8, -4.2, 2.6], [4, 0.5, 1.4], [-4, 0.5, 1.4], [0.5, -2.5, 3.6]]) {
        const p = c.to.clone().addScaledVector(side, s).addScaledVector(c.dir, back);
        p.y = Math.max(0.6, c.to.y + up);
        const clear = (lineOfSight(game.C, p, c.to) ? 1 : 0) + (lineOfSight(game.C, p, low) ? 1 : 0);
        if (clear > best) { best = clear; c.watch = p; }
        if (clear === 2) break;
      }
      camera.position.copy(c.watch);
    }
    const cam = c.watch.clone().lerp(c.to, c.after * 0.07);
    camera.position.lerp(cam, 1 - Math.exp(-5 * dt));
    camera.lookAt(c.to.x + c.dir.x * 0.5, c.to.y - Math.min(0.7, c.after * 0.7), c.to.z + c.dir.z * 0.5);
    camera.fov = damp(camera.fov, 40, 4, dt);
  }
  camera.updateProjectionMatrix();
  if (c.phase === 'after' && (c.after > 1.5 || c.skip)) endCine();
}

/* ---------------- what happened ---------------- */
let msgTimer = 0, hintTimer = 0;
function message(text, bad, secs = 1.8) {
  const m = $('msg');
  m.textContent = text; m.classList.toggle('bad', !!bad); m.classList.add('show');
  msgTimer = secs;
}
function hint(text, secs = 5) { const h = $('hint'); h.textContent = text; h.classList.remove('hidden'); hintTimer = secs; }
const distTo = (p) => Math.hypot(p.x - EYE.x, p.y - EYE.y, p.z - EYE.z);
const panOf = (p) => { const v = new V3(p.x, p.y, p.z).project(camera); return clamp(v.x * 0.5, -0.8, 0.8); };
// sound arrives later from further away
const late = (p) => (cine ? 0 : Math.min(0.7, distTo(p) / 343));

function handle(e) {
  const demo = game.demo;
  switch (e.type) {
    case 'spawn': people.add(e.actor); break;
    case 'shot': {
      if (e.quiet) { sound.play('shot', { gain: 0.45, lowpass: 1400, rate: 1.15, dry: true }); sound.play('crack', { gain: 0.4, dry: true }); }
      else { sound.play('shot', { gain: 1, echo: 0.7, dry: true }); sound.play('boom', { gain: 0.5, rate: 0.9, dry: true }); }
      view.recoilV += e.quiet ? 0.28 : 0.42; view.shake = Math.max(view.shake, 0.35);
      gun.kick = 1; gun.flashT = e.quiet ? 0.02 : 0.06;
      if (game.mag > 0) { gun.boltT = 0; gun.boltDur = game.boltTime(); gun.boltSound = false; gun.cased = false; }
      view.flash = e.quiet ? 0 : 0.06;
      if (navigator.vibrate && TOUCH) navigator.vibrate(35);
      break;
    }
    case 'reload':
      gun.reloadT = 0; gun.reloadDur = e.dur; gun.boltT = 9;
      sound.play('reload', { gain: 0.9, rate: clamp(3.1 / e.dur, 0.9, 1.6), vary: 0, delay: 0.1, dry: true });
      break;
    case 'hit':
      fx.blood(e.point, e.dir, e.zone === 'head');
      sound.play('flesh', { gain: clamp(1.4 - distTo(e.point) / 220, 0.4, 1), delay: late(e.point), pan: panOf(e.point) });
      if (!e.lethal) { sound.play('grunt', { gain: 0.5, delay: late(e.point) + 0.1 }); message('Armour: aim for the head', false, 1.3); hitmark('#fff'); }
      break;
    case 'death': {
      const v = people.get(e.actor.id);
      if (v) {
        v.die(e.dir, e.point, e.zone, e.blast, game);
        v.thud = (p) => sound.play('thud', { gain: clamp(1 - distTo(p) / 260, 0.25, 0.8), delay: late(p), pan: panOf(p) });
      }
      if (e.zone !== 'head' && Math.random() < 0.7) sound.play('grunt', { gain: 0.45, delay: late(e.point || e.actor) + 0.05, pan: panOf(e.point || e.actor) });
      spotted.delete(e.actor.id);
      break;
    }
    case 'kill': {
      const el = document.createElement('div');
      el.className = 'k';
      el.innerHTML = `<div class="pts">+${e.pts.toLocaleString()}</div><div class="tags">${e.tags.join(' · ')}</div>`;
      $('pop').innerHTML = ''; $('pop').appendChild(el);
      $('mult').textContent = e.mult > 1 ? `STREAK ${e.streak} · ×${e.mult.toFixed(2).replace(/0$/, '')}` : '';
      hitmark(e.zone === 'head' ? '#ffb347' : '#ff4a2e');
      sound.play('radio', { gain: 0.35, rate: e.zone === 'head' ? 1.5 : 1.15, delay: 0.25, dry: true });
      break;
    }
    case 'miss': $('mult').textContent = ''; break;
    case 'impact': {
      fx.impact(e.point, e.normal, e.mat);
      const g = clamp(1.1 - distTo(e.point) / 240, 0.2, 0.9), o = { gain: g, delay: late(e.point), pan: panOf(e.point) };
      if (e.mat === 'metal') { sound.play('metal', o); if (Math.random() < 0.5) sound.play('ricochet', { ...o, gain: g * 0.5, echo: 0.4 }); }
      else if (e.mat === 'concrete') { sound.play('dirt', { ...o, rate: 1.4 }); if (Math.random() < 0.35) sound.play('ricochet', { ...o, gain: g * 0.6 }); }
      else sound.play('dirt', o);
      break;
    }
    case 'barrel': world.removeBarrel(e.barrel); break;
    case 'explode': {
      fx.explosion(e.point);
      const d = distTo(e.point);
      sound.play('explode', { gain: clamp(1.5 - d / 300, 0.5, 1), echo: 0.8, delay: late(e.point), pan: panOf(e.point) * 0.5 });
      view.shake = Math.max(view.shake, clamp(1.6 - d / 120, 0.2, 1.2));
      break;
    }
    case 'lamp':
      world.killLamp(e.lamp.i);
      fx.sparks(e.point, 26, { speed: 4 });
      sound.play('metal', { gain: 0.6, rate: 1.8, delay: late(e.point) });
      break;
    case 'alert':
      if (demo) break;
      sound.play('radio', { gain: 0.8, rate: 0.75, dry: true });
      message(e.why === 'body' ? 'A body has been found: silence him' : e.why === 'wounded' ? 'He is wounded: finish it' : 'He heard that: silence him', true, 2);
      break;
    case 'alarm':
      if (demo) break;
      sound.siren(true);
      message('Alarm', true, 2);
      if (!mission.hostages) hint(TOUCH ? 'They are firing back: DUCK when a red ▼ flashes' : 'They are firing back: hold C when a red ▼ flashes', 5);
      break;
    case 'message': if (!demo) message(e.text, e.bad, 3); break;
    case 'glint':
      sound.play('radio', { gain: 0.7, rate: 0.6, dry: true });
      message('Sniper: find the glint', true, 2);
      break;
    case 'enemyAim': break;
    case 'enemyFire': {
      const v = people.get(e.actor.id);
      if (!v || !v.muzzle) break;
      v.fire();
      const from = v.muzzle.clone();
      const to = e.exec ? new V3(0, 0.9, -104.6) : new V3(EYE.x, EYE.y - 0.1, EYE.z);
      if (!e.hit && !e.exec) { to.x += (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 2); to.y += (Math.random() - 0.35) * 1.8; }
      if (!e.exec) fx.tracer(from, to);
      const d = from.distanceTo(camera.position);
      sound.play('enemy', { gain: clamp(1.2 - d / 300, 0.35, 0.9), echo: 0.5, delay: Math.min(0.55, d / 343), pan: panOf(from) });
      if (e.exec) break;
      const flight = d / 430;
      if (e.hit) {
        view.damage = Math.min(1, view.damage + (e.sniper ? 0.9 : 0.42)); view.shake = Math.max(view.shake, e.sniper ? 1.1 : 0.6);
        sound.play('flesh', { gain: 0.8, delay: flight, dry: true }); sound.play('thud', { gain: 0.7, delay: flight, dry: true });
        view.hitDir = Math.atan2(e.actor.x - EYE.x, -(e.actor.z - EYE.z)) + view.yaw; view.hitDirT = 1.2;
        if (navigator.vibrate && TOUCH) navigator.vibrate([60, 30, 60]);
      } else {
        sound.play('crack', { gain: 0.9, delay: flight, pan: (to.x - EYE.x) * 0.5, dry: true });
        if (Math.random() < 0.4) sound.play('ricochet', { gain: 0.4, delay: flight + 0.02, pan: (to.x - EYE.x) * 0.5 });
        fx.puff({ x: to.x * 0.9, y: 12.4, z: -1.6 }, 6, [0.5, 0.4, 0.26], { size: 0.08, grow: 0.5, life: 0.7 });
        view.shake = Math.max(view.shake, 0.18);
      }
      break;
    }
    case 'breach':
      people.remove(e.actor.id);
      view.damage = Math.min(1, view.damage + 0.8); view.shake = 0.9;
      sound.play('explode', { gain: 0.45, rate: 1.4, dry: true });
      message('Breach: one got through', true, 1.4);
      break;
    case 'wave':
      message(`Wave ${e.n}`, false, 2);
      sound.play('radio', { gain: 0.8, rate: 1, dry: true });
      break;
    case 'waveClear': view.endT = 1.8; view.perks = e; view.breath = false; break;
    case 'cleared': for (const [id] of [...people.views]) if (!game.actors.some((a) => a.id === id)) people.remove(id); break;
    case 'win': if (!demo) { view.result = [true, e]; view.endT = cine ? 2.4 : 1.2; mode = 'end'; sound.siren(false); } break;
    case 'fail': if (!demo) { view.result = [false, e]; view.endT = 2.2; mode = 'end'; message(e.reason, true, 2.2); } break;
    default:
  }
}
function hitmark(color) {
  const h = $('hitmark');
  h.style.setProperty('--c', color);
  h.classList.remove('on'); void h.offsetWidth; h.classList.add('on');
}

/* ---------------- HUD ---------------- */
let hudCache = {};
const set = (id, key, v, f) => { if (hudCache[key] !== v) { hudCache[key] = v; f($(id), v); } };
function updateHud(dt) {
  if (msgTimer > 0) { msgTimer -= dt; if (msgTimer <= 0) $('msg').classList.remove('show'); }
  if (hintTimer > 0) { hintTimer -= dt; if (hintTimer <= 0) $('hint').classList.add('hidden'); }
  const g = game;
  set('score', 'score', g.score, (el, v) => { el.textContent = v.toLocaleString(); });
  const left = g.m.endless ? `WAVE ${g.wave} · ${g.hostiles().length + g.waveQueue.length} ATTACKERS` : g.alarm ? 'ALARM RAISED' : `${g.hostiles().length} HOSTILE${g.hostiles().length === 1 ? '' : 'S'} · UNDETECTED`;
  set('left', 'left', left, (el, v) => { el.textContent = v; el.classList.toggle('alarm', v === 'ALARM RAISED'); });
  set('hp', 'hp', Math.round(g.player.hp), (el, v) => { el.firstElementChild.style.transform = `scaleX(${v / 100})`; el.firstElementChild.style.background = v < 35 ? '#ff4a2e' : '#f3ede1'; });
  set('lung', 'lung', Math.round(view.lung * 100), (el, v) => { el.firstElementChild.style.transform = `scaleX(${v / 100})`; el.firstElementChild.style.background = view.winded > 0 ? '#ff4a2e' : '#8fd3ff'; });
  const size = g.magSize();
  set('rounds', 'rounds', `${g.mag}/${size}`, (el) => { el.innerHTML = Array.from({ length: size }, (_, i) => `<i class="${i < g.mag ? '' : 'out'}"></i>`).join(''); });
  set('reserve', 'reserve', g.reloadT > 0 ? 'RELOADING' : g.reserve === Infinity ? '7.62 · ∞' : `7.62 · ${g.reserve}`, (el, v) => { el.textContent = v; });
  const w = g.windAt();
  set('wind', 'wind', w.toFixed(1), (el) => { el.innerHTML = `WIND<br><b>${w > 0 ? '' : '◀ '}${Math.abs(w).toFixed(1)} m/s${w > 0 ? ' ▶' : ''}</b>`; });
  $('dmgdir').style.opacity = view.hitDirT > 0 ? Math.min(1, view.hitDirT) : 0;
  $('dmgdir').style.transform = `rotate(${view.hitDir}rad)`;
  view.hitDirT -= dt;

  if (wantsLock() && mode === 'play') hint('Click to take aim', 0.2);
  // tutorial, one nudge at a time
  else if (g.m.hints && hintTimer <= 0) {
    let h = null;
    if (!view.scoped && g.stats.shots === 0) h = TOUCH ? 'Drag to aim, then tap SCOPE' : 'Move the mouse to look, right-click to scope in';
    else if (view.scoped && g.stats.shots === 0 && !view.breath) h = TOUCH ? 'Hold BREATH to steady the sights, then FIRE' : 'Hold Shift to steady the sights, then click';
    else if (g.stats.shots > 0 && g.stats.shots < 3 && !g.alarm) h = 'Take the ones nobody is watching. A found body means alarm';
    if (h) hint(h, 0.2);
  }
}

const proj = new V3();
function updateMarks(dt) {
  const seen = new Set();
  const w = innerWidth, h = innerHeight;
  for (const a of game.actors) {
    if (!a.alive || a.kind === 'civ') continue;
    const head = bodyOf(a).head;
    proj.set(head.x, head.y + 0.35, head.z).project(camera);
    const onScreen = proj.z < 1 && Math.abs(proj.x) < 1 && Math.abs(proj.y) < 1;
    // looking at someone through the glass marks him
    if (view.scope > 0.8 && onScreen && Math.hypot(proj.x * camera.aspect, proj.y) < 0.3) {
      const t = (spotted.get(a.id) || 0) + dt;
      spotted.set(a.id, t);
    }
    const aiming = (a.state === 'aim' && a.aimT > 1.2) || (a.aimT > 0 && (a.state === 'combat' || a.state === 'rush')) || a.state === 'execute';
    const cls = a.state === 'alert' ? 'alert' : aiming && a.kind !== 'sniper' ? 'aim' : (spotted.get(a.id) || 0) > 0.25 ? 'spot' : null;
    if (!cls) continue;
    let x = (proj.x * 0.5 + 0.5) * w, y = (-proj.y * 0.5 + 0.5) * h;
    if (!onScreen) {
      if (cls === 'spot') continue;
      const dx = proj.z > 1 ? -proj.x : proj.x, dy = proj.z > 1 ? -proj.y : proj.y;
      const k = 1 / Math.max(Math.abs(dx), Math.abs(dy), 0.001);
      x = (dx * k * 0.9 * 0.5 + 0.5) * w; y = (-dy * k * 0.82 * 0.5 + 0.5) * h;
    }
    seen.add(a.id);
    let el = marks.get(a.id);
    if (!el) { el = document.createElement('div'); el.innerHTML = '<i></i>'; $('marks').appendChild(el); marks.set(a.id, el); }
    const label = a.state === 'alert' ? a.alertT.toFixed(1) : a.state === 'execute' ? a.execT.toFixed(0) : a.kind === 'officer' && cls === 'spot' ? 'TARGET' : '';
    el.className = `mk ${cls}`;
    el.style.transform = `translate(${x}px, ${y}px)`;
    const i = el.firstElementChild;
    if (i.dataset.l !== label) { i.dataset.l = label; i.innerHTML = label ? `<span>${label}</span>` : ''; }
  }
  for (const [id, el] of marks) if (!seen.has(id)) { el.remove(); marks.delete(id); }
}

/* the reticle: mil-dot crosshair, range, zoom, and the ballistic computer's dot */
const rc = $('reticle'), rg = rc.getContext('2d');
let rangeT = 0, range = null, compDot = null;
function drawReticle(dt) {
  const w = rc.width, h = rc.height;
  rg.clearRect(0, 0, w, h);
  if (view.scope < 0.6 || cine || (mode !== 'play' && mode !== 'end' && mode !== 'pause')) return;
  const cx = w / 2, cy = h / 2, R = Math.min(w / h, 1) * 0.47 * h;
  const mil = (h / 2) / Math.tan((camera.fov * Math.PI) / 360) * 0.001;
  const alpha = (view.scope - 0.6) / 0.4;
  const px = Math.max(1, h / 800);
  rg.save();
  rg.globalAlpha = alpha;
  rg.beginPath(); rg.arc(cx, cy, R, 0, 7); rg.clip();
  const ink = view.thermal && mission.thermal ? 'rgba(10,10,10,0.95)' : skyName === 'night' ? 'rgba(112,34,22,0.85)' : 'rgba(8,6,3,0.92)';
  rg.strokeStyle = ink; rg.fillStyle = ink;
  const line = (x0, y0, x1, y1, lw) => { rg.lineWidth = lw; rg.beginPath(); rg.moveTo(x0, y0); rg.lineTo(x1, y1); rg.stroke(); };
  const post = Math.min(R * 0.62, mil * 12);
  line(cx - R, cy, cx - post, cy, 5 * px); line(cx + post, cy, cx + R, cy, 5 * px); line(cx, cy + post, cx, cy + R, 5 * px); line(cx, cy - R, cx, cy - post, 5 * px);
  line(cx - post, cy, cx - 6 * px, cy, 1.1 * px); line(cx + 6 * px, cy, cx + post, cy, 1.1 * px); line(cx, cy + 6 * px, cx, cy + post, 1.1 * px); line(cx, cy - post, cx, cy - 6 * px, 1.1 * px);
  for (let i = 1; i <= 8; i++) {
    const y = cy + i * mil;
    if (i * mil < post && i * mil > 5 * px) { rg.beginPath(); rg.arc(cx, y, Math.max(1.5 * px, Math.min(3 * px, mil * 0.14)), 0, 7); rg.fill(); }
    if (i <= 6 && i * mil < post && mil > 7 * px) for (const s of [-1, 1]) line(cx + s * i * mil, cy - 3.5 * px, cx + s * i * mil, cy + 3.5 * px, 1.2 * px);
  }
  rg.fillStyle = '#ff3b1f';
  rg.beginPath(); rg.arc(cx, cy, 1.9 * px, 0, 7); rg.fill();

  rangeT -= dt;
  if (rangeT <= 0 && game) {
    rangeT = 0.08;
    const dir = camera.getWorldDirection(new V3());
    const d = { x: dir.x * 600, y: dir.y * 600, z: dir.z * 600 };
    let u = d.y < 0 ? -EYE.y / d.y : 1;
    const hits = game.cast(EYE, d, { bodies: [] });
    if (hits.length) u = Math.min(u, hits[0].u);
    range = u < 1 ? Math.round(u * 600) : null;
    compDot = null;
    if (save.up.computer) {
      const p = game.predict(EYE, { x: dir.x, y: dir.y, z: dir.z }, false);
      if (p.point) compDot = new V3(p.point.x, p.point.y, p.point.z);
    }
  }
  if (compDot) {
    proj.copy(compDot).project(camera);
    rg.strokeStyle = '#ff3b1f'; rg.lineWidth = 1.6 * px;
    rg.beginPath(); rg.arc((proj.x * 0.5 + 0.5) * w, (-proj.y * 0.5 + 0.5) * h, 5 * px, 0, 7); rg.stroke();
  }
  const fs = Math.round(Math.max(13 * px, R * 0.052));
  rg.font = `700 ${fs}px "Barlow Condensed", sans-serif`;
  rg.shadowColor = 'rgba(0,0,0,0.9)'; rg.shadowBlur = 4 * px;
  rg.fillStyle = '#ffd9a0';
  rg.textAlign = 'left';
  rg.fillText(range ? `${range} m` : '--- m', cx + R * 0.3, cy + R * 0.36);
  rg.fillText(`${view.zoomNow.toFixed(1)}×`, cx - R * 0.42, cy + R * 0.36);
  const wind = game.windAt();
  rg.textAlign = 'center';
  rg.fillText(`${wind < 0 ? '◀ ' : ''}${Math.abs(wind).toFixed(1)} m/s${wind > 0 ? ' ▶' : ''}`, cx, cy - R * 0.66);
  rg.restore();
}

/* ---------------- the frame ---------------- */
let last = performance.now(), slow = 0, frames = 0, fpsT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000;
  last = now;
  const dt = Math.min(0.05, Math.max(0, raw));
  if (!game || mode === 'loading') return;
  if (!view.manual) tick(dt);
  render(dt);
  // drop resolution if this machine can't keep up
  frames++; fpsT += raw;
  if (fpsT > 2.5) {
    const fps = frames / fpsT;
    if (!DEBUG && !document.hidden && mode === 'play') {
      slow = fps < 45 ? slow + 1 : fps > 57 ? slow - 1 : 0;
      if (slow >= 2 && ratioScale > 0.65) { ratioScale *= 0.86; slow = 0; resize(); }
      else if (slow <= -4 && ratioScale < 1.2) { ratioScale *= 1.08; slow = 0; resize(); }
    }
    frames = 0; fpsT = 0;
  }
}

function tick(dt) {
  view.t += dt;
  const t = view.t;
  const frozen = mode === 'pause' || mode === 'perk' || mode === 'result';
  let scale = 1;
  const focusing = view.breath && view.scope > 0.5 && view.winded <= 0 && view.lung > 0;
  if (cine) scale = cine.phase === 'fly' ? (cine.skip ? 1 : cine.rate) : (cine.skip ? 1 : 0.28);
  else if (focusing && game.perks.focus) scale = 0.45;
  if (mode === 'end') scale *= 0.5;
  const sdt = frozen ? 0 : dt * scale;

  game.player.duck = view.duck > 0.55;
  if (!frozen) {
    if (mode === 'menu') {
      if (!view.menuFrozen) game.update(sdt);
    } else game.update(sdt);
    for (const e of game.drain()) handle(e);
    people.update(sdt, game);
    fx.update(sdt, game.windAt(), camera);
    world.update(t, game.windAt());
  }

  if ((mode === 'end' || (mode === 'play' && view.perks)) && view.endT > 0) {
    view.endT -= dt;
    if (view.endT <= 0) {
      if (cine) endCine();
      if (mode === 'end') { view.perks = null; showResult(...view.result); }
      else { const p = view.perks; view.perks = null; showPerks(p); }
    }
  }

  // breath
  if (focusing) { view.lung = Math.max(0, view.lung - dt / (3.4 + 1.3 * (save.up.lungs || 0))); if (view.lung <= 0) { view.winded = 2.6; sound.play('inhale', { gain: 0.8, dry: true }); } }
  else { view.lung = Math.min(1, view.lung + dt / 3.2); view.winded -= dt; }
  if (focusing && !view.wasFocusing) sound.play('inhale', { gain: 0.5, rate: 1.1, dry: true });
  view.wasFocusing = focusing;
  view.focus = damp(view.focus, focusing ? 1 : 0, 6, dt);
  view.heartT -= dt;
  const hurt = game.player.hp < 40 && mode === 'play';
  if ((focusing || hurt) && view.heartT <= 0 && !cine) {
    view.heartT = hurt ? 0.72 : lerp(1.05, 0.7, 1 - view.lung);
    sound.play('heart', { gain: 0.8, vary: 0, dry: true });
    view.beat = 1;
  }
  view.beat = damp(view.beat || 0, 0, 9, dt);

  // aim, sway, recoil
  view.duck = damp(view.duck, view.duckKey ? 1 : 0, 11, dt);
  const wantScope = view.scoped && view.duck < 0.2 && gun.reloadT >= gun.reloadDur && !cine;
  view.scope = clamp(view.scope + (wantScope ? dt : -dt) / 0.16, 0, 1);
  view.zoomNow = damp(view.zoomNow, view.zoom, 14, dt);
  let amp = 0.0019 * (1 - 0.2 * (save.up.steady || 0));
  if (focusing) amp *= 0.1;
  if (view.winded > 0) amp *= 2.6;
  if (game.player.hp < 40) amp *= 1.5;
  const sk = view.scope > 0.5 ? 1 : 0.35;
  view.swayX = damp(view.swayX, (Math.sin(t * 1.13) * 0.75 + Math.sin(t * 2.71 + 1.3) * 0.25) * amp * sk, 8, dt);
  view.swayY = damp(view.swayY, (Math.sin(t * 1.87 + 0.4) * 0.55 + Math.sin(t * 0.83) * 0.45) * amp * sk, 8, dt);
  view.recoilV += (-view.recoil * 120 - view.recoilV * 17) * dt;
  view.recoil += view.recoilV * dt;
  view.shake = Math.max(0, view.shake - dt * 3);
  view.damage = Math.max(0, view.damage - dt * 0.9);
  view.flash = Math.max(0, view.flash - dt * 0.7);
  view.lagX = damp(view.lagX || 0, 0, 10, dt); view.lagY = damp(view.lagY || 0, 0, 10, dt);

  if (cine) cineCamera(dt);
  else if (mode === 'menu') {
    const u = t * 0.045;
    camera.position.set(Math.sin(u) * 9, 16 + Math.sin(u * 1.7) * 1.5, -16 - Math.cos(u * 0.8) * 8);
    camera.lookAt(Math.sin(u * 0.6) * 14 - 6, 3, -120);
    camera.fov = baseFov() * 0.82; camera.updateProjectionMatrix();
  } else {
    const shake = view.shake * view.shake * 0.012;
    camera.position.set(EYE.x, EYE.y - view.duck * 1.55, EYE.z + view.duck * 0.25);
    camera.rotation.set(
      view.pitch + view.swayY + view.recoil * 0.12 + (Math.random() - 0.5) * shake + view.beat * 0.00035 * (view.scope > 0.5 ? 1 : 0) - view.duck * 0.1,
      view.yaw + view.swayX + (Math.random() - 0.5) * shake,
      (Math.random() - 0.5) * shake * 0.6,
    );
    const s = view.scope * view.scope * (3 - 2 * view.scope);
    const fov = baseFov();
    camera.fov = s > 0.5 ? (2 * Math.atan(Math.tan((fov * Math.PI) / 360) / view.zoomNow) * 180) / Math.PI : fov * (1 - s * 0.3);
    camera.updateProjectionMatrix();
  }

  // thermal is something the glass does
  const thermal = !!(mission.thermal && view.thermal && view.scope > 0.5 && !cine && mode !== 'menu');
  if (thermal !== people.thermal) people.setThermal(thermal);
  people.fovScale = Math.max(0.25, camera.fov / 58);

  // the rifle
  const hip = 1 - view.scope;
  if (gun.boltT < gun.boltDur) {
    gun.boltT += sdt;
    const u = gun.boltT / gun.boltDur;
    if (!gun.boltSound && u > 0.2) { gun.boltSound = true; sound.play(gun.boltDur < 0.95 ? 'boltFast' : 'bolt', { gain: 0.8, rate: clamp(1.35 / gun.boltDur, 0.95, 1.5), vary: 0.02, dry: true }); }
    if (!gun.cased && u > 0.42) { gun.cased = true; ejectCasing(); sound.play('casing', { gain: 0.35, delay: 0.5, dry: true }); }
    const lift = clamp((u - 0.2) / 0.12, 0, 1) - clamp((u - 0.76) / 0.12, 0, 1);
    const pull = clamp((u - 0.32) / 0.16, 0, 1) - clamp((u - 0.58) / 0.16, 0, 1);
    gun.pivot.rotation.x = -lift * 1.0; gun.pivot.position.x = gun.pivotX - pull * 0.085;
    gun.work = Math.sin(clamp((u - 0.15) / 0.8, 0, 1) * Math.PI);
  } else { gun.work = 0; gun.pivot.rotation.x = 0; gun.pivot.position.x = gun.pivotX; }
  let dip = 0;
  if (gun.reloadT < gun.reloadDur) { gun.reloadT += sdt; dip = Math.sin(clamp(gun.reloadT / gun.reloadDur, 0, 1) * Math.PI); dip = Math.min(1, dip * 1.8); }
  gun.kick = damp(gun.kick, 0, 9, dt);
  gun.flashT -= dt;
  gun.flash.visible = gun.flashT > 0;
  gun.flash.scale.setScalar(0.32 + Math.random() * 0.18); gun.flash.material.rotation = Math.random() * 6;
  gun.light.intensity = gun.flash.visible ? 6 : 0;
  const portrait = camera.aspect < 1;
  gun.root.position.set(
    (portrait ? 0.06 : 0.15) + view.lagX * 0.6 + view.swayX * 3 - view.scope * 0.13,
    -0.19 - view.lagY * 0.4 + Math.sin(t * 1.9) * 0.0022 - dip * 0.16 - (gun.work || 0) * 0.014 + view.scope * 0.05 - view.duck * 0.17,
    -0.42 + gun.kick * 0.09,
  );
  gun.root.rotation.set(gun.kick * 0.09 + view.lagY - dip * 0.45 + (gun.work || 0) * 0.02, 0.055 + view.lagX * 1.5 + dip * 0.35, -(gun.work || 0) * 0.16 + dip * 0.3 + view.duck * 0.5);
  gun.root.visible = mode !== 'menu' && !cine && view.scope < 0.55 && hip > 0;
  for (const c of casings) {
    if (c.t > 1.2) { c.m.visible = false; continue; }
    c.t += sdt; c.v.y -= 4.5 * sdt; c.m.position.addScaledVector(c.v, sdt * 0.55);
    c.m.rotation.x += sdt * 11; c.m.rotation.z += sdt * 8;
    c.m.visible = view.scope < 0.55;
  }
  // light the rifle as the world is lit, from where you are facing
  const inv = camera.quaternion.clone().invert();
  gunSun.position.copy(sunDir).applyQuaternion(inv);
  gunScene.environmentRotation.set(0, skyRot - view.yaw, 0);

  if (mode === 'play' || mode === 'end') { updateHud(dt); updateMarks(dt); }
}

function render(dt) {
  const u = lens.final.uniforms;
  u.time.value = view.t;
  const s = cine || mode === 'menu' ? 0 : view.scope;
  u.scope.value = s > 0.5 ? clamp((s - 0.5) * 3.5, 0, 1) : 0;
  u.radius.value = Math.min(camera.aspect, 1) * 0.47;
  u.eye.value.set(clamp((view.lagX || 0) * 0.9, -0.05, 0.05), clamp(-(view.lagY || 0) * 0.9 - view.recoil * 0.12, -0.06, 0.06));
  u.thermal.value = people.thermal ? 1 : 0;
  u.damage.value = Math.max(view.damage, game.player.hp < 35 && mode === 'play' ? 0.22 + 0.1 * Math.sin(view.t * 7) : 0);
  u.flash.value = view.flash;
  u.focus.value = view.focus;
  u.haze.value = s > 0.5 && !people.thermal ? sky.haze * clamp((view.zoomNow - 3) / 8, 0, 1) : 0;
  u.horizon.value = 0.5 - (camera.rotation.x / (camera.fov * Math.PI / 180));
  u.fade.value = mode === 'result' ? 0.15 : 0;
  renderer.shadowMap.needsUpdate = (view.frame = (view.frame || 0) + 1) % 2 === 0 || view.manual;
  lens.render(scene, camera, gun.root.visible ? gunScene : null, gunCam);
  drawReticle(dt);
}

/* ---------------- start ---------------- */
async function start() {
  resize();
  fxT = fxTextures();
  const bar = $('loadBar');
  let a = 0, b = 0, c = 0;
  const prog = () => { bar.style.transform = `scaleX(${0.03 + a * 0.55 + b * 0.3 + c * 0.12})`; };
  sound.preload();
  [A, K] = await Promise.all([
    loadWorldAssets(ASSETS, renderer, (p) => { a = p; prog(); }),
    loadPeople(ASSETS, (p) => { b = p; prog(); }),
  ]);
  $('loadStep').textContent = 'Building the outpost';
  M = makeMaterials(A);
  world = new World(scene, A, M, layout(), LITE);
  people = new People(scene, K, A, fxT);
  fx = new FX(scene, fxT);
  buildGun();
  await setSky('dusk');
  c = 1; prog();
  newGame(MISSIONS[0], { demo: true, seed: 3 });
  $('loadStep').textContent = 'Zeroing the rifle';
  // compile the shaders before the first frame is shown
  renderer.compile(scene, camera);
  renderer.compile(gunScene, gunCam);
  window.__obReady = true;
  $('loading').classList.add('hidden');
  mode = 'menu';
  show('menu');
  refreshMenu();
  sound.wantAmbient = 'dusk';
  last = performance.now();
  requestAnimationFrame(frame);
}
// the first tap anywhere wakes the sound
addEventListener('pointerdown', () => sound.unlock(), { once: false, capture: true });
addEventListener('keydown', () => sound.unlock(), { capture: true });

if (DEBUG) {
  window.__ob = {
    sound,
    get game() { return game; }, get mode() { return mode; }, view, camera, scene, renderer, save, lens, gun,
    get people() { return people; }, get world() { return world; }, get cine() { return cine; },
    startMission, toMenu, fire, setScope, showBrief, showArmory, showContracts, showHelp,
    // point the sights at a world point
    lookAt(x, y, z) { const dx = x - EYE.x, dy = y - EYE.y, dz = z - EYE.z; view.yaw = Math.atan2(-dx, -dz); view.pitch = Math.atan2(dy, Math.hypot(dx, dz)); view.swayX = view.swayY = 0; },
    step(secs, h = 1 / 60) { view.manual = true; for (let i = 0; i < secs / h; i++) tick(h); render(h); },
    auto() { view.manual = false; },
  };
}

start().catch((err) => { console.error(err); $('loadStep').textContent = 'Could not start: ' + err.message; });
