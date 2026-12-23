// Ten painted backdrops. They always sit out of focus behind the character.
const S = 1600;
const rnd = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const lin = (g, x0, y0, x1, y1, st) => { const q = g.createLinearGradient(x0, y0, x1, y1); st.forEach(([t, c]) => q.addColorStop(t, c)); return q; };
const glow = (g, x, y, r, c, a = 1, mode = 'lighter') => { g.save(); g.globalCompositeOperation = mode; g.globalAlpha = a; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); };
const fill = (g, c) => { g.fillStyle = c; g.fillRect(0, 0, S, S); };
function ridge(g, R, y, amp, rough, col) { g.fillStyle = col; g.beginPath(); g.moveTo(0, S); let ph = [R() * 9, R() * 9, R() * 9, R() * 9]; for (let x = 0; x <= S; x += 6) { let v = Math.sin(x / 260 + ph[0]) + .55 * Math.sin(x / 115 + ph[1]) + rough * (.5 * Math.sin(x / 41 + ph[2]) + .3 * Math.sin(x / 17 + ph[3])); g.lineTo(x, y - v * amp); } g.lineTo(S, S); g.fill(); }
function leaves(g, R, n, x, y, r, cols, len) { for (let i = 0; i < n; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * r, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * .8; g.save(); g.translate(px, py); g.rotate(R() * 6.28); g.fillStyle = cols[Math.floor(R() * cols.length)]; g.beginPath(); g.ellipse(0, 0, len * (.6 + R() * .8), len * .22, 0, 0, 6.28); g.fill(); g.restore(); } }

const P = {
  office(g, R) {
    fill(g, lin(g, 0, 0, 0, S, [[0, '#3b3a40'], [1, '#1c1b20']]));
    g.fillStyle = lin(g, 0, 160, 0, 1050, [[0, '#6e8fb8'], [.55, '#e9b98a'], [1, '#f6d9b0']]); g.fillRect(90, 120, 1420, 960);
    for (let L = 0; L < 3; L++) for (let x = 90; x < 1500;) { const w = 50 + R() * 90, h = 160 + R() * (430 - L * 90), y = 1080 - h + L * 30; g.fillStyle = [`rgba(120,120,150,.75)`, `rgba(84,84,112,.9)`, `rgba(48,48,68,1)`][L]; g.fillRect(x, y, w, h); for (let k = 0; k < h / 26; k++) for (let q = 0; q < w / 16; q++) if (R() < .22) { g.fillStyle = 'rgba(255,215,150,.75)'; g.fillRect(x + 5 + q * 16, y + 8 + k * 26, 7, 11); } x += w + 6; }
    glow(g, 1130, 760, 520, 'rgba(255,190,110,.75)'); g.fillStyle = '#221f24'; for (const x of [90, 560, 1030, 1490]) g.fillRect(x - 11, 110, 24, 980); g.fillRect(80, 104, 1430, 22); g.fillRect(80, 1070, 1430, 26);
    fill2(g, 0, 1096, '#2a2529', '#120f12'); g.fillStyle = '#3d2a1e'; g.fillRect(0, 1240, S, 60); g.fillStyle = lin(g, 0, 1300, 0, S, [[0, '#26190f'], [1, '#0f0a07']]); g.fillRect(0, 1300, S, 300);
    g.fillStyle = '#1b2b1e'; g.fillRect(60, 1010, 90, 230); leaves(g, R, 90, 110, 860, 190, ['#2f5a37', '#3f7446', '#234a2c'], 80); lamp(g, 1430, 1010, 1);
  },
  city(g, R) {
    fill(g, lin(g, 0, 0, 0, S, [[0, '#050a1c'], [.5, '#1a1f45'], [.75, '#4a2f5c'], [1, '#140f22']]));
    for (let L = 0; L < 4; L++) for (let x = -20; x < S;) { const w = 60 + R() * 110, h = 300 + R() * (760 - L * 130), y = 1330 - h + L * 50; g.fillStyle = ['#1b2145', '#151a38', '#0f132b', '#0a0d1f'][L]; g.fillRect(x, y, w, h + 400); const c = R() < .7 ? '255,205,130' : R() < .5 ? '140,205,255' : '255,140,170'; for (let k = 0; k < h / 24; k++) for (let q = 0; q < w / 18; q++) if (R() < .3) { g.fillStyle = `rgba(${c},${.3 + R() * .7})`; g.fillRect(x + 6 + q * 18, y + 10 + k * 24, 8, 12); } x += w + R() * 14; }
    for (let i = 0; i < 90; i++) { const c = ['255,190,90', '255,90,80', '110,190,255', '255,235,190', '90,230,200'][Math.floor(R() * 5)]; glow(g, R() * S, 1180 + R() * 380, 22 + R() * 40, `rgba(${c},.95)`, .8); } glow(g, 800, 1250, 800, 'rgba(255,130,90,.35)');
  },
  study(g, R) {
    fill(g, '#1d110a'); const C = ['#6b2420', '#23413a', '#1f2f4f', '#7a5a2a', '#4a2c3e', '#8b6b43', '#30362a', '#92402b', '#c3a873'];
    for (let y = 60; y < 1250; y += 200) { g.fillStyle = '#120a05'; g.fillRect(0, y, S, 176); for (let x = 14; x < S;) { if (R() < .07) { x += 40 + R() * 60; continue; } const w = 17 + R() * 27, h = 112 + R() * 54; g.fillStyle = C[Math.floor(R() * C.length)]; g.fillRect(x, y + 176 - h, w, h); g.fillStyle = 'rgba(255,220,150,.45)'; if (R() < .6) { g.fillRect(x + 3, y + 176 - h * .8, w - 6, 5); g.fillRect(x + 3, y + 176 - h * .3, w - 6, 4); } g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + w - 5, y + 176 - h, 5, h); x += w + 2; } g.fillStyle = lin(g, 0, y + 176, 0, y + 200, [[0, '#6a3f22'], [1, '#2f1a0c']]); g.fillRect(0, y + 176, S, 24); }
    for (const x of [0, 520, 1060, 1572]) { g.fillStyle = '#3f2412'; g.fillRect(x, 0, 28, 1270); } g.fillStyle = lin(g, 0, 1250, 0, S, [[0, '#4a2a16'], [1, '#170c05']]); g.fillRect(0, 1250, S, 350);
    g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = lin(g, 0, 0, S, 0, [[0, '#f3cf9c'], [.5, '#8a6a4a'], [1, '#f0c48c']]); g.fillRect(0, 0, S, S); g.restore(); lamp(g, 230, 1010, 1.25); lamp(g, 1400, 980, 1.1);
  },
  savanna(g, R) {
    fill(g, lin(g, 0, 0, 0, S, [[0, '#f0a94e'], [.35, '#f7c878'], [.62, '#fbe3ae'], [.66, '#c99a4a'], [1, '#6e4a1c']])); glow(g, 1080, 880, 560, 'rgba(255,240,190,.95)'); g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(1080, 880, 86, 0, 7); g.fill();
    ridge(g, R, 1030, 26, .3, 'rgba(190,130,80,.75)'); ridge(g, R, 1075, 12, .8, '#a97838');
    for (const [x, y, k] of [[300, 1090, 1], [1370, 1075, .62], [760, 1060, .34]]) { g.fillStyle = '#4a3316'; g.beginPath(); g.moveTo(x - 16 * k, y); g.quadraticCurveTo(x - 8 * k, y - 190 * k, x - 90 * k, y - 330 * k); g.lineTo(x - 72 * k, y - 332 * k); g.quadraticCurveTo(x + 4 * k, y - 230 * k, x + 80 * k, y - 340 * k); g.lineTo(x + 100 * k, y - 338 * k); g.quadraticCurveTo(x + 26 * k, y - 180 * k, x + 18 * k, y); g.fill(); leaves(g, R, 420, x, y - 380 * k, 300 * k, ['#5c5520', '#4a4a1c', '#746a28', '#3b3a16'], 34 * k); }
    for (let i = 0; i < 5200; i++) { const y = 1090 + R() * R() * 540, k = (y - 1060) / 540; g.strokeStyle = `rgba(${170 + R() * 70},${115 + R() * 60},${40 + R() * 40},.6)`; g.lineWidth = 1 + k * 4; const x = R() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - .4) * 60 * k, y - 20 - 130 * k); g.stroke(); }
  },
  jungle(g, R) {
    fill(g, lin(g, 0, 0, 0, S, [[0, '#cfe3b4'], [.4, '#7fa86c'], [1, '#12241a']])); glow(g, 760, 260, 800, 'rgba(255,250,200,.8)');
    for (let L = 0; L < 4; L++) { const c = [['#8fb27c', '#9dbd86'], ['#567f4e', '#6b9358'], ['#2c5433', '#3c6a3c'], ['#12301d', '#1f4526', '#2c5a30']][L]; for (let i = 0; i < 9 - L; i++) { const x = R() * S, w = 18 + L * 20; g.fillStyle = c[0]; g.beginPath(); g.moveTo(x - w * .5, 0); g.lineTo(x + w * .5, 0); g.lineTo(x + w, S); g.lineTo(x - w, S); g.fill(); } for (let i = 0; i < 12; i++) leaves(g, R, 60, R() * S, L === 3 ? (R() < .5 ? R() * 260 : 1200 + R() * 400) : R() * (500 + L * 90), 190, c, 36 + L * 26); g.fillStyle = `rgba(210,232,190,${.16 - L * .035})`; g.fillRect(0, 0, S, S); }
    g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 7; i++) { const x = 380 + i * 130; g.fillStyle = lin(g, 0, 0, 0, 1300, [[0, 'rgba(255,248,190,.17)'], [1, 'rgba(255,248,190,0)']]); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 50, 0); g.lineTo(x - 260 + i * 30, 1300); g.lineTo(x - 420 + i * 30, 1300); g.fill(); } g.restore();
    for (let i = 0; i < 14; i++) leaves(g, R, 40, R() * S, 1330 + R() * 260, 200, ['#0e2917', '#183a20', '#28542c'], 90);
  },
  beach(g, R) {
    fill(g, lin(g, 0, 0, 0, S, [[0, '#29407a'], [.28, '#8f6d9d'], [.46, '#f39b7a'], [.58, '#ffd79a'], [.585, '#c98a7c'], [.74, '#38557c'], [.8, '#5e7f8f'], [.82, '#e8cba0'], [1, '#b98d62']])); g.fillStyle = '#fff0c4'; g.beginPath(); g.arc(620, 890, 70, 0, 7); g.fill(); glow(g, 620, 890, 640, 'rgba(255,190,120,.8)');
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(255,${170 + R() * 60},${140 + R() * 60},.22)`; g.beginPath(); g.ellipse(R() * S, 200 + R() * 520, 120 + R() * 300, 8 + R() * 26, 0, 0, 7); g.fill(); }
    for (let i = 0; i < 520; i++) { const y = 942 + R() * 320, d = (y - 940) / 330; g.fillStyle = `rgba(255,225,175,${.5 * (1 - Math.min(1, Math.abs((R() * S) - 620) / 1200))})`; g.fillRect(620 + (R() - .5) * (140 + 1500 * d * R()), y, 20 + 90 * d, 2 + 5 * d); } g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 16; g.beginPath(); for (let x = 0; x <= S; x += 10) g.lineTo(x, 1290 + Math.sin(x / 150) * 14 + Math.sin(x / 47) * 5); g.stroke();
    g.strokeStyle = '#241a22'; g.lineWidth = 34; g.beginPath(); g.moveTo(1510, 1420); g.quadraticCurveTo(1450, 900, 1330, 520); g.stroke(); g.strokeStyle = '#1d1a22'; for (let i = 0; i < 9; i++) { const a = -3 + i * .72, ex = 1330 + Math.cos(a) * 330, ey = 520 + Math.sin(a) * 170 + 110; for (let k = 0; k < 26; k++) { const t = k / 26, x = 1330 + (ex - 1330) * t, y = 520 + (ey - 520) * t - Math.sin(t * 3.1) * 90; g.lineWidth = 9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 14 * Math.sign(ex - 1330), y + 74 * Math.sin(t * 2.6) + 8); g.stroke(); } }
  },
  mountain(g, R) {
    fill(g, lin(g, 0, 0, 0, S, [[0, '#5d86bd'], [.35, '#b9cfe6'], [.55, '#ffdcc0'], [.7, '#f5b79a'], [1, '#26303f']])); glow(g, 420, 760, 620, 'rgba(255,215,170,.85)');
    const peak = (x, y, w, c, sn) => { g.fillStyle = c; g.beginPath(); g.moveTo(x - w, 1250); let px = x - w; for (let i = 1; i <= 14; i++) { px = x - w + w * i / 14; g.lineTo(px, 1250 - (1250 - y) * Math.pow(i / 14, 1.12) + (i < 14 ? (R() - .5) * 34 : 0)); } for (let i = 1; i <= 14; i++) g.lineTo(x + w * i / 14, 1250 - (1250 - y) * Math.pow(1 - i / 14, 1.12) + (R() - .5) * 34); g.fill(); g.fillStyle = sn; g.beginPath(); g.moveTo(x, y + 4); for (let i = 1; i < 8; i++) g.lineTo(x - w * .3 * i / 8, y + (1250 - y) * .33 * i / 8 + R() * 10); for (let i = 0; i < 12; i++) g.lineTo(x - w * .28 + w * .58 * i / 12, y + (1250 - y) * (.27 + R() * .13)); g.fill(); };
    peak(1180, 330, 640, '#6d7fa3', '#f7efe9'); peak(300, 520, 520, '#7f8fb0', '#fdf0e6'); peak(760, 600, 460, '#52638a', '#f3e6e0');
    for (let L = 0; L < 3; L++) { g.fillStyle = 'rgba(255,232,214,.3)'; g.fillRect(0, 930 + L * 90, S, 80); ridge(g, R, 1110 + L * 110, 26, .5, ['#435673', '#2c3e52', '#17232d'][L]); for (let i = 0; i < 60; i++) { const x = R() * S, h = 60 + L * 45 + R() * 40, y = 1130 + L * 112; g.fillStyle = ['#435673', '#2c3e52', '#17232d'][L]; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + h * .25, y + 30); g.lineTo(x - h * .25, y + 30); g.fill(); } }
  },
  stage(g, R) {
    fill(g, '#1a0406'); for (let x = 0; x < S; x += 2) { const v = Math.sin(x / 27 + Math.sin(x / 190) * 2.6) * .5 + .5, k = .22 + .78 * Math.pow(v, 1.4); g.fillStyle = `rgb(${158 * k + 8},${16 * k + 2},${22 * k + 4})`; g.fillRect(x, 0, 2, 1290); }
    g.fillStyle = lin(g, 0, 0, 0, 1290, [[0, 'rgba(0,0,0,.65)'], [.4, 'rgba(0,0,0,.05)'], [1, 'rgba(0,0,0,.45)']]); g.fillRect(0, 0, S, 1290); for (let i = 0; i < 6; i++) { const x = i * 320; g.fillStyle = '#6d0b12'; g.beginPath(); g.moveTo(x - 10, 0); g.lineTo(x + 330, 0); g.quadraticCurveTo(x + 160, 330, x - 10, 0); g.fill(); g.strokeStyle = '#d2a045'; g.lineWidth = 12; g.beginPath(); g.moveTo(x, 6); g.quadraticCurveTo(x + 160, 330, x + 320, 6); g.stroke(); }
    g.fillStyle = lin(g, 0, 1290, 0, S, [[0, '#6e431f'], [1, '#2b170a']]); g.fillRect(0, 1290, S, 310); g.fillStyle = 'rgba(0,0,0,.3)'; for (let y = 1290; y < S; y += 38) g.fillRect(0, y, S, 4); glow(g, 800, 700, 900, 'rgba(255,215,160,.5)'); for (let i = 0; i < 9; i++) glow(g, 100 + i * 175, 1300, 90, 'rgba(255,220,150,.9)');
  },
  space(g, R) {
    fill(g, '#04040e'); for (let i = 0; i < 26; i++) { const x = R() * S; glow(g, x, 300 + x * .6 + (R() - .5) * 420, 180 + R() * 280, ['rgba(120,60,190,.35)', 'rgba(40,90,200,.35)', 'rgba(220,80,130,.28)', 'rgba(40,170,190,.25)'][i % 4]); }
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${200 + R() * 55},${210 + R() * 45},255,${R()})`; const r = R() * R() * 3.4 + .5; g.beginPath(); g.arc(R() * S, R() * S, r, 0, 7); g.fill(); } for (let i = 0; i < 24; i++) glow(g, R() * S, R() * S, 26 + R() * 26, 'rgba(210,225,255,1)');
    g.save(); g.beginPath(); g.arc(1190, 430, 250, 0, 7); g.clip(); g.fillStyle = lin(g, 980, 220, 1420, 660, [[0, '#ffd9a4'], [.45, '#c9774a'], [1, '#1c0b12']]); g.fillRect(900, 150, 600, 600); for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(${R() < .5 ? '255,235,200' : '120,50,30'},.2)`; g.fillRect(900, 190 + i * 32 + R() * 10, 600, 8 + R() * 18); } g.fillStyle = lin(g, 1040, 300, 1440, 640, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(2,2,10,.95)']]); g.fillRect(900, 150, 600, 600); g.restore();
    g.strokeStyle = 'rgba(255,215,170,.55)'; g.lineWidth = 20; g.beginPath(); g.ellipse(1190, 430, 410, 74, -.32, -.42, Math.PI + .42); g.stroke();
  },
  studio(g, R) {
    fill(g, lin(g, 0, 0, 0, S, [[0, '#2d4a4c'], [.8, '#6d8a86'], [1, '#30484a']])); glow(g, 800, 640, 1000, 'rgba(210,235,225,.6)');
    for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(16,32,34,${i % 2 ? .16 : .08})`; g.fillRect(i * 178, 0, 178, 1330); } g.fillStyle = '#1b2c2e'; g.fillRect(1180, 240, 330, 430); g.fillStyle = '#c9b48b'; g.fillRect(1196, 256, 298, 398); g.fillStyle = '#a34f38'; g.beginPath(); g.arc(1345, 455, 110, 0, 7); g.fill(); g.fillStyle = '#243b3d'; g.fillRect(0, 1330, S, 300);
    lamp(g, 190, 960, 1.3); g.fillStyle = '#203a2a'; leaves(g, R, 120, 1450, 1080, 220, ['#2c5a3b', '#3f7a50', '#1f422c'], 86);
  },
};
function fill2(g, x, y, a, b) { g.fillStyle = lin(g, 0, y, 0, S, [[0, a], [1, b]]); g.fillRect(x, y, S, S - y); }
function lamp(g, x, y, k) { glow(g, x, y, 560 * k, 'rgba(255,180,90,.75)'); g.fillStyle = '#2a1c12'; g.fillRect(x - 7 * k, y + 60 * k, 14 * k, 210 * k); g.fillStyle = lin(g, 0, y - 60 * k, 0, y + 70 * k, [[0, '#ffd79a'], [1, '#fff3d6']]); g.beginPath(); g.moveTo(x - 58 * k, y - 60 * k); g.lineTo(x + 58 * k, y - 60 * k); g.lineTo(x + 100 * k, y + 70 * k); g.lineTo(x - 100 * k, y + 70 * k); g.fill(); }

export const BUILTIN = [
  ['office', 'Corner office', 'office boardroom work business window desk'], ['city', 'City at night', 'city night skyline street lights urban traffic downtown'], ['study', 'Old bookshelf', 'bookshelf study bookshelf books lamp living room'],
  ['savanna', 'Savanna', 'savanna savannah africa grassland golden sunset plains'], ['jungle', 'Jungle', 'jungle forest rainforest trees woods'], ['beach', 'Beach at dusk', 'beach sea ocean sunset shore palm'],
  ['mountain', 'Mountain dawn', 'mountain peak snow sunrise dawn summit hills'], ['stage', 'Theatre stage', 'stage theatre theater curtain spotlight'], ['space', 'Deep space', 'space galaxy planet stars universe'], ['studio', 'Teal studio', 'studio podcast plain room teal'],
].map(([id, name, t]) => ({ id, name, tags: t.split(' ') }));
export function paint(id) { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); P[id](g, rnd(id.length * 977 + id.charCodeAt(0) * 31)); return c; }
