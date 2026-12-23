// Reads the prompt and the words, then plans the scenes.
export const POSES = [{ name: 'Upright', p: { pitch: 0 } }, { name: 'Pointing', p: { pitch: 0.12 } }, { name: 'Thinking', p: { pitch: 0 } }, { name: 'Leaning', p: { pitch: -0.08 } }, { name: 'At ease', p: { pitch: -0.1 } }, { name: 'Fingers together', p: { pitch: 0 } }, { name: 'Raised palm', p: { pitch: 0 } }, { name: 'Open hand', p: { pitch: 0 } }, { name: 'Fist', p: { pitch: 0 } }, { name: 'Explaining', p: { pitch: 0 } }, { name: 'Making a point', p: { pitch: 0 } }, { name: 'Open hand, other side', p: { pitch: 0 } }, { name: 'Finger to temple', p: { pitch: 0 } }, { name: 'Finger to cheek', p: { pitch: 0 } }, { name: 'Deep in thought', p: { pitch: 0 } }, { name: 'Chin up', p: { pitch: -0.1 } }, { name: 'Head tilt', p: { pitch: 0 } }, { name: 'Leaning, listening', p: { pitch: 0 } }, { name: 'Hands on lap', p: { pitch: 0 } }, { name: 'Diamond hands', p: { pitch: 0 } }, { name: 'Fierce', p: { pitch: 0.1 } }];
export const POSE_KEYS = ['upright', 'point', 'think', 'lean', 'ease', 'steeple', 'palm', 'offer', 'fist', 'explain', 'pinch', 'openright', 'temple', 'cheek', 'thought2', 'chinup', 'tilt', 'brow', 'lap', 'diamond', 'fierce'];
// Facial reactions: how far each part of the face travels
export const REACTS = {
  calm: { name: 'Calm', f: {} },
  smile: { name: 'Smile', f: { smile: 1, squint: .45, browL: .25, browR: .25, ear: .2, pitch: -.12 } },
  surprise: { name: 'Surprised', f: { browL: 1.05, browR: 1.05, startle: .95, ear: .7, pitch: -.35 } },
  curious: { name: 'Curious', f: { browL: 1.05, browR: -.15, squint: .12, tilt: .05, ear: .5 } },
  doubt: { name: 'Doubtful', f: { browR: .9, browL: -.45, squint: .6, furrow: .35, tilt: -.035, yaw: -.3 } },
  serious: { name: 'Serious', f: { furrow: .95, squint: .55, browL: -.4, browR: -.4, sneer: .3, pitch: .28 } },
  sad: { name: 'Gentle', f: { browL: .5, browR: .5, furrow: .5, squint: .25, smile: -.25, pitch: .3, tilt: .03 } },
};
export const SHOTS = { wide: 'Wide', medium: 'Medium', close: 'Close up', both: 'Both' };

const LEX = {
  office: 'office work job boss business company money invest investment salary meeting career client profit cash bank wealth finance budget deal ceo manager employee productivity rich expensive cost price economy market stock',
  city: 'city night urban skyline success traffic car building street downtown modern tower lights ambition luxury',
  study: 'study library book books read reading learn learning history knowledge school wisdom story idea mind think brain teacher student write philosophy habit psychology secret lesson home room lamp fireplace',
  savanna: 'savanna savannah africa wild animal hunt survive predator grass plains king pride herd zebra desert dry sun hot',
  jungle: 'jungle forest tree trees green rain rainforest leaf leaves danger hidden plant nature river tiger mist amazon wood woods',
  beach: 'beach sea ocean rest relax holiday wave waves sunset calm vacation island water peace breathe sand coast shore',
  mountain: 'mountain mountains climb goal journey snow peak challenge future morning hope sky cold hill top dream freedom sunrise dawn',
  stage: 'stage curtain crowd fame performance show truth audience applause theatre theater spotlight comedy joke laugh funny act',
  space: 'space universe star stars planet moon galaxy infinity infinite cosmos earth rocket gravity time alien',
  studio: 'studio plain podcast interview simple clean neutral wall grey gray',
};
const PLACES = 'kitchen classroom temple hospital train airport garden restaurant cafe street village farm shop mall gym stadium castle palace lab laboratory church school bedroom bathroom bus road bridge harbour ship cave volcano waterfall lake pool hotel lobby boardroom courtroom newsroom museum market park house balcony rooftop desert snow river'.split(' ');
export const LABELS = 'office,boardroom,city at night,street,library,living room,bedroom,kitchen,restaurant,cafe,classroom,temple,palace,hospital,airport,train,car,road,village,farm,garden,park,jungle,forest,savanna,desert,beach,ocean,river,waterfall,lake,mountain,snow,sunset,sunrise,sky,space,stage,theatre,studio,plain wall,gym,stadium,shop,market,museum,rooftop,rain,fire'.split(',');
const FEEL = {
  surprise: 'wow incredible unbelievable shock shocking suddenly imagine secret million billion amazing never huge insane whoa surprise surprising crazy actually truth guess',
  smile: 'love great happy happiness good win success smile thank thanks enjoy best friend friends beautiful laugh funny joke proud congratulations perfect freedom relax easy welcome sweet hope better',
  serious: 'danger dangerous warning stop fear wrong worst lie lies lose losing loss problem fail failure enemy fight war must waste mistake kill death power hunt predator serious discipline trap hard bad',
  sad: 'sad sorry alone lonely pain cry tears regret lost poor tired grief goodbye hurt broken',
  doubt: 'but however maybe really sure think supposedly honestly except although claim pretend excuse excuses either',
};
const STOP = new Set('the a an and or of to in on at it is are was were be been he she they them his her its this that with for from as by you your i we our so but if then than not no do does did have has had will can could would should about into over out up down all just very more most when while what who how why there here one two'.split(' '));
export const stem = w => w.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '').replace(/(ies)$/, 'y').replace(/(ing|ed|es|s)$/, m => m.length >= 2 ? '' : m).replace(/s$/, '');
const toks = s => (s || '').split(/[^\p{L}\p{M}\p{N}]+/u).filter(w => w.length > 1 && !STOP.has(w.toLowerCase())).map(stem).filter(Boolean);
const FEELS = Object.fromEntries(Object.entries(FEEL).map(([k, v]) => [k, new Set(v.split(' ').map(w => stem(w)))]));
const LEXS = Object.fromEntries(Object.entries(LEX).map(([k, v]) => [k, new Set(v.split(' ').map(stem))]));
const tagset = b => { const s = new Set(toks(b.name).concat(...(b.tags || []).map(toks))); return s; };

export function keyScore(text, b) { // how well a backdrop suits some words, 0 and up
  const T = toks(text), own = tagset(b); let s = 0;
  for (const t of T) { if (own.has(t)) s += 2.2; for (const k in LEXS) if (LEXS[k].has(t) && (b.id === k || own.has(stem(k)))) s += 1; }
  return s;
}
export function feel(text, i, n) {
  const T = text.split(/[^\p{L}\p{M}\p{N}']+/u).filter(Boolean).map(stem), sc = {}; for (const k in FEELS) sc[k] = T.reduce((a, t) => a + (FEELS[k].has(t) ? 1 : 0), 0);
  if (/\?/.test(text)) sc.curious = 1.6; if (/!/.test(text)) sc.surprise += .8; if (/^(but|however|except|sure|well)\b/i.test(text.trim())) sc.doubt += .8; if (i === n - 1) sc.smile += 1.3; if (/\b(no|not|never|don't)\b/i.test(text)) sc.serious += .5;
  const [k, v] = Object.entries(sc).sort((a, b) => b[1] - a[1])[0]; return v >= .8 ? k : 'calm';
}
const direct = (text, b) => { const own = tagset(b); return toks(text).reduce((s, t) => s + (own.has(t) ? 1 : 0), 0) + (b.id && LEXS[b.id] ? toks(text).filter(t => t === stem(b.id)).length : 0) + (b.mine ? .1 : 0); };

const MOODS = [
  [/\b(calm|soft|gentle|peaceful|slow|soothing|quiet)\b/, { pace: 6.4, grade: 'soft', label: 'Calm pace' }],
  [/\b(fast|energetic|quick|punchy|snappy|viral|hype)\b/, { pace: 3, grade: 'bright', label: 'Fast cuts' }],
  [/\b(dramatic|dark|serious|intense|mystery|scary|moody|noir)\b/, { pace: 4.6, grade: 'dark', label: 'Dark and dramatic' }],
  [/\b(premium|luxury|cinematic|classy|elegant|expensive|film)\b/, { pace: 5.2, grade: 'film', label: 'Cinematic look' }],
  [/\b(warm|cozy|cosy|friendly|kind|golden|nostalgic|vintage|old)\b/, { pace: 5, grade: 'warm', label: 'Warm look' }],
  [/\b(funny|comedy|witty|humou?r|playful|joke)\b/, { pace: 3.6, grade: 'bright', label: 'Playful pace' }],
];
export const GRADES = {
  natural: {}, soft: { sat: .92, con: .98, lo: [1.03, 1.02, 1.06], hi: [1.02, 1.0, .98], vig: .3 }, bright: { sat: 1.12, con: 1.08, vig: .3 },
  dark: { sat: .82, con: 1.16, lo: [.82, .92, 1.08], hi: [1.0, .98, .94], vig: .8 }, film: { sat: .97, con: 1.05, lo: [.92, 1.03, 1.1], hi: [1.06, 1.01, .93], vig: .45, grain: .045 }, warm: { sat: 1.02, con: 1.05, lo: [1.06, .98, .9], hi: [1.05, 1.0, .9], vig: .5 },
};
const COL = { yellow: '#ffd23f', red: '#ff5147', green: '#4fdc7c', blue: '#59b7ff', orange: '#ff9d3c', pink: '#ff8fb8', white: '#ffffff', gold: '#f4c65a' };

export function readPrompt(prompt, bds, chars) {
  const P = { notes: [], missing: [], cues: [], pace: 4.8, grade: 'natural' }, txt = ' ' + (prompt || '').toLowerCase().replace(/[’]/g, "'") + ' ';
  const neg = w => new RegExp(`\\b(no|without|not|don't|remove)\\b[^.,;]{0,14}\\b${w}`).test(txt);
  for (const [re, m] of MOODS) if (re.test(txt)) { P.pace = m.pace; P.grade = m.grade; P.notes.push(m.label); break; }
  if (/\b(16\s*[:x]\s*9|landscape|horizontal|long form|widescreen)\b/.test(txt)) P.format = '16:9'; else if (/\b(square|1\s*[:x]\s*1)\b/.test(txt)) P.format = '1:1'; else if (/\b(9\s*[:x]\s*16|vertical|shorts?|reels?|tiktok|portrait)\b/.test(txt)) P.format = '9:16';
  if (P.format) P.notes.push('Frame ' + P.format);
  if (neg('(captions?|subtitles?|text)')) { P.captions = false; P.notes.push('No captions'); } else if (/\b(captions?|subtitles?)\b/.test(txt)) { P.captions = true; const c = Object.keys(COL).find(c => new RegExp(`${c}[^.,;]{0,12}(caption|subtitle)|(caption|subtitle)s?[^.,;]{0,14}${c}`).test(txt)); if (c) P.capColor = COL[c]; P.notes.push(c ? `Captions in ${c}` : 'Captions on'); }
  if (chars.length > 1) {
    if (/\b(both|two characters|conversation|dialogue|debate|talk to each other|talking to each other|interview|each other|together)\b/.test(txt)) { P.cast = 'both'; P.notes.push('Both characters talk'); }
    else { const hit = chars.map((c, i) => [toks(c.name).some(t => toks(txt).includes(t)), i]).filter(x => x[0]); if (hit.length === 1) { P.cast = hit[0][1]; P.notes.push(`${chars[hit[0][1]].name} speaks`); } else if (hit.length > 1) { P.cast = 'both'; P.notes.push('Both characters talk'); } }
  }
  const react = s => /\bsmil|happy face|grin/.test(s) ? 'smile' : /surpris|shocked|wide eyes/.test(s) ? 'surprise' : /\b(angry|serious|stern|frown|intense look)/.test(s) ? 'serious' : /curious|eyebrow/.test(s) ? 'curious' : /doubt|sceptic|skeptic|smirk/.test(s) ? 'doubt' : /\bsad\b|gentle look/.test(s) ? 'sad' : undefined;
  const pose = s => { const L = [[/raised? (his )?(palm|hand)|palm (up|raised|out)|hand up|stop sign/, 6], [/other side/, 11], [/open (hand|palm)|offer(s|ing)? (his )?hand/, 7], [/\bfist/, 8], [/explaining pose|explaining with/, 9], [/mak(e|es|ing) (a|his) point/, 10], [/temple pose|(touch|tap|finger)[a-z]*[^.,]{0,14}(temple|head|forehead)/, 12], [/(finger|point)[a-z]*[^.,]{0,14}(cheek|eye)/, 13], [/deep in thought/, 14], [/chin up|proud/, 15], [/tilt/, 16], [/listening/, 17], [/hands? (on|in) (his )?lap/, 18], [/diamond/, 19], [/fierce|growl|snarl/, 20], [/fingers|hands together|steepl/, 5], [/\bpointing\b|\bpoints? at\b/, 1], [/think(s|ing)?\b(?! about)|hand (on|to) (his )?chin/, 2], [/lean(s|ing)?\b/, 3], [/relax(ed|es)?|at ease|sit(s|ting)? back/, 4], [/upright|straight/, 0]]; return L.find(x => x[0].test(s))?.[1]; };
  const shot = s => /close[- ]?ups?|zoom(ed)? in/.test(s) ? 'close' : /\bwide\b/.test(s) ? 'wide' : /\bmedium\b/.test(s) ? 'medium' : undefined;
  const parts = txt.split(/[.;\n]+|,?\s+(?:and\s+)?then\s+|,\s*(?=(?:when|while|finally|after|next|end|ends|ending|finish|start|begin|open|switch|at the)\b)|\s+and\s+(?=(?:end|ends|finish|finally|when|switch|close with)\b)/).map(s => s.trim()).filter(Boolean);
  const has = q => bds.some(b => direct(q, b) >= 1), whenRe = /\b(when(ever)?|while|part)\b.*\b(talk|speak|say|mention|tell|explain|about|reach)/;
  for (let i = 0; i < parts.length; i++) { // commas split steps too, unless the pieces belong together
    const q = parts[i].split(/,\s*(?:and\s+)?/).filter(Boolean); if (q.length < 2) continue; const o = [];
    for (const f of q) { const l = o[o.length - 1]; if (l && ((whenRe.test(l) && !has(l) && !whenRe.test(f)) || (!has(f) && !whenRe.test(f) && !/\b(start|begin|open|intro|end|ends|ending|finish|finally|outro|last)\b/.test(f)))) o[o.length - 1] = l + ', ' + f; else o.push(f); }
    parts.splice(i, 1, ...o); i += o.length - 1;
  }
  let first = true;
  for (let s of parts) {
    const c = {}; let m;
    if ((m = s.match(/(\d+):(\d\d)\s*(?:to|-|–|until)\s*(\d+):(\d\d)/))) c.range = [+m[1] * 60 + +m[2], +m[3] * 60 + +m[4]];
    else if ((m = s.match(/(\d+)\s*(?:to|-|–)\s*(\d+)\s*(?:s|sec|secs|seconds)\b/))) c.range = [+m[1], +m[2]];
    if ((m = s.match(/scene\s*(\d+)/))) c.scene = +m[1] - 1;
    if ((m = s.match(/(?:when(?:ever)?|while|as|if|on the part|for the part|during the part|part)\s+(?:(?:he|she|it|they|we|i|the\s+\w+|\w+)\s+)?(?:is\s+|are\s+|gets?\s+to\s+)?(?:talk(?:s|ing)?|speak(?:s|ing)?|say(?:s|ing)?|mention(?:s|ing)?|tell(?:s|ing)?|explain(?:s|ing)?|reach(?:es)?|about)\s*(?:about|of|on|the part about)?\s+(.+?)(?=,|\s+(?:show|use|switch|cut|go|move|change|put|we see|the background|background|in the|it should)\b|$)/))) { c.when = m[1]; s = s.replace(m[0], ' '); }
    if ((m = s.match(/\b(?:when(?:ever)?|while|if)\b[^.,;]{0,14}\b(?:asks?|asking|questions?)\b(?:[^.,;]{0,10}\bquestions?\b)?/))) { c.when = 'a question'; c.asks = true; s = s.replace(m[0], ' '); }
    if (/\b(start|starts|starting|begin|begins|open|opens|opening|intro|hook|first)\b/.test(s)) c.pos = 'start'; else if (/\b(end|ends|ending|finish|finishes|finally|outro|last)\b/.test(s)) c.pos = 'end'; else c.pos = 'next';
    c.pose = pose(s); c.shot = shot(s); c.react = react(s);
    const rank = bds.map(b => [direct(s, b), b]).filter(x => x[0] >= 1).sort((a, b) => b[0] - a[0]);
    const speaksOf = /\b(about|explain|explains|explaining|talking|talks|topic|video on)\b/.test(s) && !/\b(background|backdrop|scene|in an?|in the|at the|at an?|on an?|on the|show|set in)\b/.test(s);
    if (rank.length && !speaksOf) {
      c.bd = rank[0][1].id; // several places named in one breath become steps
      const more = rank.filter(r => r[1].id !== c.bd && r[0] >= 1 && /,|\band\b|\bto\b/.test(s)).map(r => r[1]);
      if (more.length && !c.when && c.scene == null && !c.range) { const pos = b => Math.min(...[...tagset(b)].map(t => { const i = s.search(new RegExp('\\b' + t)); return i < 0 ? 1e9 : i; })); const all = [rank[0][1], ...more].sort((a, b) => pos(a) - pos(b)).filter((b, i, l) => i === 0 || pos(b) !== pos(l[i - 1])); all.forEach((b, i) => P.cues.push({ ...c, bd: b.id, pos: i === 0 ? c.pos : c.pos === 'end' ? 'end' : 'next' })); first = false; continue; }
    } else if (!speaksOf) { const pl = PLACES.find(p => new RegExp(`\\b${p}s?\\b`).test(s)); if (pl && !P.missing.includes(pl)) P.missing.push(pl); }
    if (c.bd || ((c.pose != null || c.shot || c.react) && (c.when || c.range || c.scene != null || c.pos !== 'next'))) P.cues.push(c);
    else { if (c.pose != null) P.pose = c.pose; if (c.shot) P.shot = c.shot; if (c.react) P.react = c.react; }
    first = false;
  }
  const placed = P.cues.filter(c => c.bd), nm = id => bds.find(b => b.id === id)?.name || id;
  if (placed.length === 1 && placed[0].pos === 'next' && !placed[0].when && !placed[0].range && placed[0].scene == null) { P.only = placed[0].bd; P.notes.push(`${nm(P.only)} throughout`); }
  else for (const c of placed) P.notes.push(c.when ? `${nm(c.bd)} for "${c.when.trim()}"` : c.range ? `${nm(c.bd)} from ${c.range[0]}s to ${c.range[1]}s` : c.scene != null ? `Scene ${c.scene + 1}: ${nm(c.bd)}` : c.pos === 'start' ? `Opens on ${nm(c.bd)}` : c.pos === 'end' ? `Ends on ${nm(c.bd)}` : `Then ${nm(c.bd)}`);
  return P;
}

const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ctx: { prompt, sentences, duration, bds, chars, sim(sentIdx,bdIdx)->0..1 optional, seed }
export function plan(ctx) {
  const { sentences: S, duration, bds, chars } = ctx, P = readPrompt(ctx.prompt, bds, chars), R = rng(ctx.seed || 7);
  // 1. group sentences into scenes of a comfortable length, cutting inside pauses
  const both = P.cast === 'both', scenes = [], lines = [];
  for (const s of S) { // a very long sentence is cut at its widest inner gap
    const queue = [s]; while (queue.length) { const q = queue.shift(); if (q.words.length > 7 && q.end - q.start > P.pace * 1.7) { let k = 0, b = -1; for (let i = 3; i < q.words.length - 3; i++) { const g = q.words[i].start - q.words[i - 1].end + (/[,;:]$/.test(q.words[i - 1].text) ? .3 : 0) - Math.abs(i / q.words.length - .5) * .3; if (g > b || k === 0) { b = g; k = i; } } const mk = w => ({ start: w[0].start, end: w[w.length - 1].end, text: w.map(x => x.text).join(' '), words: w, who: q.who }); queue.unshift(mk(q.words.slice(0, k)), mk(q.words.slice(k))); } else if (!q.words.length && q.end - q.start > P.pace * 1.8) { const n = Math.round((q.end - q.start) / P.pace), d = (q.end - q.start) / n; for (let i = 0; i < n; i++) lines.push({ start: q.start + i * d, end: q.start + (i + 1) * d, text: '', words: [] }); } else lines.push(q); }
  }
  for (const l of lines) { const c = scenes[scenes.length - 1]; const joined = c ? l.end - c.start : 0; if (c && (c.who || null) === (l.who || null) && (joined <= P.pace * 1.15 || c.end - c.start < 1.6) && !(both && /\?$/.test(c.text))) { c.end = l.end; c.text = (c.text + ' ' + l.text).trim(); } else scenes.push({ start: l.start, end: l.end, text: l.text, who: l.who }); }
  if (scenes.length > 1 && scenes[scenes.length - 1].end - scenes[scenes.length - 1].start < 1.3 && !both) { const z = scenes.pop(), y = scenes[scenes.length - 1]; y.end = z.end; y.text += ' ' + z.text; }
  scenes.forEach((s, i) => { s.start = i === 0 ? 0 : s.start - Math.min(.12, (s.start - scenes[i - 1]._e) / 2); s._e = s.end; }); scenes.forEach((s, i) => { s.end = i < scenes.length - 1 ? scenes[i + 1].start : duration; delete s._e; });
  const n = scenes.length;
  // 2. backdrops: what the prompt says comes first, then what the words suggest
  const lock = new Array(n).fill(null), set = (i, c, hard) => { if (i < 0 || i >= n) return; if (c.bd && (hard || lock[i] == null)) lock[i] = c.bd; if (c.pose != null) scenes[i].pose = c.pose; if (c.shot) scenes[i].shot = c.shot; if (c.react) scenes[i].react = c.react; };
  if (P.only) lock.fill(P.only);
  else {
    for (const c of P.cues) {
      if (c.scene != null) set(c.scene, c, 1);
      else if (c.range) scenes.forEach((s, i) => { const m = (s.start + s.end) / 2; if (m >= c.range[0] && m < c.range[1]) set(i, c, 1); });
      else if (c.asks) { const q = scenes.map((s, i) => /\?/.test(s.text) ? i : -1).filter(i => i >= 0); if (q.length) q.forEach(i => set(i, c, 1)); else P.notes.push('No question was heard in the voiceover'); }
      else if (c.when) { const T = toks(c.when); const sc = scenes.map((s, i) => { const W = toks(s.text); return [T.reduce((a, t) => a + (W.some(w => w === t || (t.length > 3 && w.startsWith(t)) || (w.length > 3 && t.startsWith(w))) ? 1 : 0), 0) + (ctx.simText ? Math.max(0, ctx.simText(s.text, c.when) - .86) * 8 : 0), i]; }); const top = Math.max(...sc.map(x => x[0])); if (top >= .5) sc.filter(x => x[0] >= Math.max(.5, top * .75)).forEach(x => set(x[1], c, 1)); else P.notes.push(`Could not find "${c.when.trim()}" in the voiceover`); }
    }
    const seq = P.cues.filter(c => c.scene == null && !c.range && !c.when);
    const st = seq.filter(c => c.pos === 'start'), en = seq.filter(c => c.pos === 'end'), mid = seq.filter(c => c.pos === 'next'); const line = [...st, ...mid, ...en].filter(c => c.bd || c.pose != null || c.shot || c.react);
    if (line.length) { const placed = line.filter(c => c.bd);
      if (placed.length > 1) { // walk through the places in order
        const T = scenes[n - 1].end; placed.forEach((c, k) => { c._i = k === 0 ? 0 : c.pos === 'end' && k === placed.length - 1 ? n - 1 : Math.min(n - 1, Math.max(k, scenes.findIndex(s => s.end > T * k / placed.length))); });
        for (let i = 0; i < n; i++) { let c = placed[0]; for (const q of placed) if (q._i <= i) c = q; set(i, { bd: c.bd }); } placed.forEach(c => set(c._i, c));
      } else if (placed.length === 1) set(placed[0].pos === 'end' ? n - 1 : 0, placed[0]);
      line.filter(c => !c.bd).forEach(c => set(c.pos === 'end' ? n - 1 : 0, c)); }
  }
  const pool = bds.some(b => b.mine) ? bds.filter(b => b.mine || P.cues.some(c => c.bd === b.id) || P.only === b.id) : bds;
  const B = pool.length, sco = scenes.map(s => pool.map((b, j) => { let v = Math.min(3, keyScore(s.text, b)) + .5 * Math.min(2, keyScore(ctx.prompt || '', b)); if (ctx.sim) v += 5 * ctx.sim(s.text, b); return v + (b.id === 'studio' ? .25 : 0); }));
  const cost = B > 4 ? 1.7 : 1.1, dp = [], bk = [];
  for (let i = 0; i < n; i++) { dp.push([]); bk.push([]); for (let j = 0; j < B; j++) { const v = lock[i] ? (pool[j].id === lock[i] ? 50 : 0) : sco[i][j]; let best = -1e9, bi = 0; if (i) for (let k = 0; k < B; k++) { const q = dp[i - 1][k] - (k === j ? 0 : cost); if (q > best) { best = q; bi = k; } } else best = 0; dp[i].push(best + v); bk[i].push(bi); } }
  let j = dp[n - 1].indexOf(Math.max(...dp[n - 1])); for (let i = n - 1; i >= 0; i--) { scenes[i].bd = pool[j].id; j = bk[i][j]; }
  // 3. pose, shot and speaker from how the line is said
  const used = []; let last = -1, lastShot = '', sp = both ? 0 : typeof P.cast === 'number' ? P.cast : (ctx.speaker || 0);
  scenes.forEach((s, i) => {
    s.ask = { pose: s.pose, likes: P.pose, shot: s.shot || P.shot }; const t = s.text, end = i === n - 1; let pz = s.pose ?? P.pose;
    if (pz == null) { const want = []; const add = (re, l) => { if (re.test(t)) want.push(...l); };
      if (i === 0) want.push(0, 5, 18); if (end) want.push(5, 7, 4);
      add(/\?/, [2, 14, 16, 13]); add(/\b(stop|wait|never|wrong|don't|do not|no)\b/i, [6, 8, 20]); add(/\b(remember|brain|mind|idea|secret|know|learn|memory|smart)\b/i, [12, 14, 19]); add(/\b(must|strong|power|fight|win|wins|discipline|hard|quit|hunt)\b/i, [8, 20, 1]); add(/\b(give|share|help|thank|welcome|friend|offer)\b/i, [7, 11]); add(/^(but|however|well|sure|honestly|maybe)\b/i, [16, 17, 3]); add(/\b(because|reason|means|first|second|percent|exactly|\d+)\b/i, [10, 9, 5]); add(/\b(you|your|look|listen)\b/i, [1, 7, 9]); add(/!/, [1, 20, 8]);
      const calm = [0, 4, 5, 3, 18, 15, 11, 19, 9, 7, 17]; const k = Math.floor(R() * calm.length); want.push(...calm.slice(k), ...calm.slice(0, k)); const long = s.end - s.start > 7; pz = want.find(x => !used.slice(-5).includes(x) && !(long && [2, 14, 13].includes(x))) ?? 0; }
    used.push(pz);
    s.react = s.react || P.react || 'auto';
    s.pose = pz; last = pz;
    if (both) { if (s.who) { const k = chars.findIndex(c => toks(c.name).some(t => toks(s.who).includes(t))); if (k >= 0) sp = k; else { ctx._who = ctx._who || {}; if (!(s.who in ctx._who)) ctx._who[s.who] = Object.keys(ctx._who).length % 2; sp = ctx._who[s.who]; } } else if (i) sp = 1 - sp; }
    s.speaker = sp;
    const asked = s.shot || P.shot; s.shot = asked || (i === 0 ? 'medium' : end ? 'medium' : lastShot === 'medium' ? 'close' : lastShot === 'close' ? (R() < .6 ? 'medium' : 'wide') : R() < .5 ? 'medium' : 'close'); if (!asked && [6, 7, 11].includes(s.pose)) s.shot = 'wide'; if (both && s.shot === 'wide') s.shot = 'both';
    lastShot = s.shot; s.seed = Math.floor(R() * 1e6); s.push = i % 2 ? -1 : 1; if (end) s.push = -1; delete s.who;
  });
  return { ...P, scenes, both };
}
