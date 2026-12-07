/* One Breath: real recordings (sfx/CREDITS), a canyon echo, wind, heartbeat, siren. */
export class Sound {
  constructor(base) {
    this.base = base; this.ctx = null; this.buf = {}; this.map = null;
    this.muted = false; this.loops = {};
    this.raw = null;
  }
  // fetch early; decoding needs the context, which needs a tap
  preload() {
    const get = (n) => fetch(`${this.base}${n}.mp3`).then((r) => r.arrayBuffer());
    this.raw = Promise.all([fetch(`${this.base}sfx.json`).then((r) => r.json()), get('fx'), get('wind'), get('night'), get('siren')]).catch(() => null);
  }
  async unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    c.resume();
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.24;
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.68;
    this.master.connect(comp); comp.connect(c.destination);
    this.world = c.createBiquadFilter(); this.world.type = 'lowpass'; this.world.frequency.value = 20000;
    this.world.connect(this.master);
    // the echo off the rocks: a few discrete slaps and a long dusty tail
    const len = c.sampleRate * 3, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) { const t = i / c.sampleRate; lp += ((Math.random() * 2 - 1) - lp) * 0.22; d[i] = lp * Math.exp(-t * 2.1) * 0.35 * Math.min(1, t * 12); }
      for (const [t, a] of [[0.31, 0.5], [0.57, 0.34], [0.93, 0.26], [1.5, 0.14]]) {
        const s = Math.floor((t + ch * 0.021) * c.sampleRate);
        for (let i = 0; i < 700; i++) d[s + i] += (Math.random() * 2 - 1) * a * Math.exp(-i / 190);
      }
    }
    this.verb = c.createConvolver(); this.verb.buffer = ir;
    const wet = c.createGain(); wet.gain.value = 0.55;
    this.verb.connect(wet); wet.connect(this.world);
    const data = await this.raw;
    if (!data) return;
    this.map = data[0];
    const names = ['fx', 'wind', 'night', 'siren'];
    await Promise.all(names.map(async (n, i) => { this.buf[n] = await c.decodeAudioData(data[i + 1].slice(0)); }));
    if (this.wantAmbient) this.ambient(this.wantAmbient);
  }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.68; }

  play(name, o = {}) {
    const c = this.ctx;
    if (!c || !this.buf.fx || !this.map[name]) return;
    const list = this.map[name];
    const [at, dur] = list[o.i ?? (Math.random() * list.length) | 0];
    const s = c.createBufferSource(); s.buffer = this.buf.fx;
    s.playbackRate.value = (o.rate ?? 1) * (1 + (Math.random() - 0.5) * (o.vary ?? 0.06));
    const g = c.createGain(); g.gain.value = o.gain ?? 1;
    let node = s;
    if (o.lowpass) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lowpass; node.connect(f); node = f; }
    node.connect(g);
    let out = g;
    if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan)); g.connect(p); out = p; }
    out.connect(o.dry ? this.master : this.world);
    if (o.echo) { const e = c.createGain(); e.gain.value = o.echo; out.connect(e); e.connect(this.verb); }
    s.start(c.currentTime + (o.delay || 0), at, dur);
  }

  loop(name, gain, fade = 0.8) {
    const c = this.ctx;
    if (!c || !this.buf[name]) return;
    let l = this.loops[name];
    if (!l) {
      const s = c.createBufferSource(); s.buffer = this.buf[name]; s.loop = true;
      // mp3 pads both ends with silence: loop inside it
      s.loopStart = 0.06; s.loopEnd = s.buffer.duration - 0.08;
      const g = c.createGain(); g.gain.value = 0;
      s.connect(g); g.connect(name === 'siren' ? this.verb : this.world);
      s.start(0, Math.random() * 3);
      l = this.loops[name] = { s, g };
    }
    l.g.gain.setTargetAtTime(gain, c.currentTime, fade / 3);
  }
  ambient(sky) {
    this.wantAmbient = sky;
    this.loop('wind', sky === 'night' ? 0.22 : 0.4);
    this.loop('night', sky === 'night' ? 0.7 : 0);
  }
  siren(on) { if (on || this.loops.siren) this.loop('siren', on ? 0.28 : 0, 0.5); }
  // time slows: everything goes dull and distant
  muffle(on) { if (this.world) this.world.frequency.setTargetAtTime(on ? 900 : 20000, this.ctx.currentTime, 0.06); }
}
