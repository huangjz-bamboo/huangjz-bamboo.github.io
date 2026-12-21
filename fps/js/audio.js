// Fully procedural WebAudio sound design: layered gunshots (crack/body/thump/tail), impacts, explosions,
// UI, footsteps, ambience beds per level and a light adaptive combat music layer. No audio files.
export class Audio {
  constructor() { this.ctx = null; this.vol = 0.8; this.musicVol = 0.5; this.listener = { x: 0, y: 0, z: 0, yaw: 0 }; this.combat = 0; }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.vol;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
    this.master.connect(comp); comp.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.connect(this.master);
    this.music = c.createGain(); this.music.gain.value = 0; this.music.connect(this.master);
    this.amb = c.createGain(); this.amb.gain.value = 0.5; this.amb.connect(this.master);
    this.verb = c.createConvolver(); this.verbSend = c.createGain(); this.verbSend.gain.value = 0.35;
    this.verbSend.connect(this.verb); this.verb.connect(this.master);
    this.setReverb(1.6, 3);
    const len = c.sampleRate * 2; const nb = c.createBuffer(1, len, c.sampleRate); const d = nb.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;
    // brown noise for rumbles
    const bb = c.createBuffer(1, len, c.sampleRate); const bd = bb.getChannelData(0); let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; bd[i] = last * 3.5; }
    this.brownBuf = bb;
    this.shaper = c.createWaveShaper(); const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 2.2); }
    this.shaper.curve = curve; this.shaper.connect(this.sfx);
    this._musicLoop();
  }
  setVolume(v) { this.vol = v; if (this.master) this.master.gain.value = v; }

  setReverb(seconds, decay, wet = 0.35) {
    if (!this.ctx) return;
    const c = this.ctx, len = Math.floor(c.sampleRate * seconds);
    const b = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) { const t = i / len; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * (i < c.sampleRate * 0.012 ? 0.2 : 1); }
    }
    this.verb.buffer = b; this.verbSend.gain.value = wet;
  }

  get t() { return this.ctx.currentTime; }

  // spatial destination: returns a node to connect to (gain->panner->sfx)
  _spatial(pos, base = 1, rolloff = 0.06) {
    const c = this.ctx; const g = c.createGain(); const p = c.createStereoPanner ? c.createStereoPanner() : null;
    let gain = base, pan = 0;
    if (pos) {
      const L = this.listener; const dx = pos.x - L.x, dz = pos.z - L.z, dy = (pos.y ?? 0) - L.y;
      const dist = Math.hypot(dx, dy, dz);
      gain = base / (1 + dist * rolloff);
      const rx = Math.cos(L.yaw) * dx - Math.sin(L.yaw) * dz; // right component
      const fw = -Math.sin(L.yaw) * dx - Math.cos(L.yaw) * dz;
      pan = Math.max(-1, Math.min(1, rx / (Math.abs(rx) + Math.abs(fw) + 0.5)));
    }
    g.gain.value = gain;
    if (p) { p.pan.value = pan; g.connect(p); p.connect(this.sfx); }
    else g.connect(this.sfx);
    return { node: g, gain, dist: pos ? Math.hypot(pos.x - this.listener.x, pos.z - this.listener.z) : 0 };
  }

  _noise(dest, t, dur, type, freq, q, peak, attack = 0.001, buf = null, freqEnd = null) {
    const c = this.ctx; const s = c.createBufferSource(); s.buffer = buf || this.noiseBuf;
    s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
    return g;
  }
  _tone(dest, t, dur, type, f0, f1, peak, attack = 0.002) {
    const c = this.ctx; const o = c.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
    return g;
  }

  shot(kind = 'rifle') {
    if (!this.ctx) return;
    const t = this.t, c = this.ctx, k = 0.94 + Math.random() * 0.12;
    const bus = c.createGain(); bus.gain.value = 0.9; bus.connect(this.shaper); bus.connect(this.verbSend);
    if (kind === 'shotgun') {
      this._noise(bus, t, 0.05, 'highpass', 2500, 0.7, 1.2);
      this._noise(bus, t, 0.35, 'lowpass', 1800 * k, 0.6, 1.1, 0.002, null, 300);
      this._tone(bus, t, 0.28, 'sine', 110 * k, 32, 1.4);
      this._noise(bus, t + 0.02, 0.6, 'bandpass', 500, 0.5, 0.25, 0.01);
    } else if (kind === 'pistol') {
      this._noise(bus, t, 0.03, 'highpass', 3000, 0.7, 0.9);
      this._noise(bus, t, 0.12, 'bandpass', 1400 * k, 0.9, 0.7, 0.001, null, 500);
      this._tone(bus, t, 0.12, 'sine', 180 * k, 55, 0.9);
    } else {
      this._noise(bus, t, 0.035, 'highpass', 2200, 0.7, 1.0);
      this._noise(bus, t, 0.16, 'bandpass', 950 * k, 0.8, 0.85, 0.001, null, 280);
      this._tone(bus, t, 0.16, 'sine', 150 * k, 42, 1.1);
      this._tone(bus, t, 0.03, 'square', 3200, 1800, 0.06);
      this._noise(bus, t + 0.015, 0.3, 'lowpass', 900, 0.5, 0.18, 0.01);
    }
  }
  mech(kind) { // multi-layered CoD-style mechanical weapon foley
    if (!this.ctx) return;
    const t = this.t, d = this.sfx;
    if (kind === 'magRelease') {
      this._noise(d, t, 0.025, 'bandpass', 3400, 3.5, 0.35);
      this._tone(d, t, 0.02, 'square', 2400, 1500, 0.08);
      return;
    }
    if (kind === 'magOut') {
      this._noise(d, t, 0.03, 'bandpass', 2800, 3.0, 0.38);
      this._noise(d, t + 0.015, 0.11, 'bandpass', 950, 1.8, 0.42, 0.01, null, 2100);
      this._tone(d, t, 0.05, 'triangle', 320, 180, 0.22);
      return;
    }
    if (kind === 'pouch') {
      this._noise(d, t, 0.12, 'bandpass', 680, 0.9, 0.22, 0.03, null, 420);
      return;
    }
    if (kind === 'magIn') {
      // Initial lip index click + heavy palm-slap seat lock
      this._noise(d, t, 0.03, 'bandpass', 1900, 2.6, 0.34);
      this._tone(d, t + 0.045, 0.09, 'sine', 165, 62, 0.72);
      this._noise(d, t + 0.045, 0.065, 'bandpass', 1450, 2.2, 0.62);
      this._tone(d, t + 0.05, 0.035, 'square', 2650, 1850, 0.11);
      return;
    }
    if (kind === 'magSlap') {
      this._tone(d, t, 0.1, 'sine', 180, 52, 0.85);
      this._noise(d, t, 0.07, 'lowpass', 1600, 1.2, 0.72);
      this._noise(d, t + 0.01, 0.04, 'bandpass', 2900, 3.0, 0.52);
      return;
    }
    if (kind === 'boltBack') {
      this._noise(d, t, 0.085, 'bandpass', 1800, 2.4, 0.48, 0.005, null, 3200);
      this._tone(d, t, 0.06, 'sawtooth', 620, 980, 0.08);
      return;
    }
    if (kind === 'bolt' || kind === 'boltSlam') {
      this._tone(d, t, 0.08, 'sine', 210, 75, 0.68);
      this._noise(d, t, 0.055, 'bandpass', 2750, 2.5, 0.65);
      this._tone(d, t + 0.005, 0.11, 'sine', 4100, 3850, 0.06);
      return;
    }
    if (kind === 'magDrop') {
      this._noise(d, t, 0.05, 'bandpass', 1100, 1.8, 0.25);
      this._tone(d, t, 0.045, 'triangle', 480, 290, 0.16);
      return;
    }
    if (kind === 'perfect') {
      this.mech('boltSlam');
      this._tone(d, t, 0.16, 'triangle', 1175, 1568, 0.14);
      return;
    }
    const map = { pump: [950, 0.1, 0.55], shell: [2100, 0.055, 0.42], switch: [1400, 0.055, 0.26], empty: [3400, 0.03, 0.34] };
    const [f, dur, p] = map[kind] || map.switch;
    this._noise(d, t, dur, 'bandpass', f, 2.4, p);
    this._tone(d, t, dur * 0.6, 'square', f * 1.4, f, p * 0.08);
    if (kind === 'shell') this._tone(d, t, 0.06, 'sine', 190, 95, 0.35);
    if (kind === 'pump') {
      this._tone(d, t, 0.07, 'sine', 160, 70, 0.38);
      this._noise(d, t + 0.095, dur, 'bandpass', f * 1.45, 2.8, p * 0.9);
      this._tone(d, t + 0.095, 0.06, 'sine', 220, 90, 0.35);
    }
  }
  hit(head = false, kill = false) {
    if (!this.ctx) return;
    const t = this.t, d = this.sfx;
    if (head) { this._tone(d, t, 0.35, 'sine', 1850, 1800, 0.35); this._tone(d, t, 0.25, 'sine', 3700, 3650, 0.12); }
    this._tone(d, t, 0.07, 'triangle', 2400 + Math.random() * 300, 1600, 0.22);
    this._noise(d, t, 0.04, 'highpass', 4000, 1, 0.25);
    if (kill) {
      this._tone(d, t + 0.01, 0.25, 'sine', 120, 40, 0.9);
      this._noise(d, t + 0.01, 0.2, 'lowpass', 1200, 0.7, 0.6, 0.002, null, 200);
      this._tone(d, t + 0.02, 0.18, 'square', 660, 330, 0.06);
    }
  }
  metalImpact(pos) {
    if (!this.ctx) return; const s = this._spatial(pos, 0.5); if (s.dist > 60) return;
    this._noise(s.node, this.t, 0.06, 'bandpass', 3000 + Math.random() * 2000, 2, 0.5);
    if (Math.random() < 0.25) this._tone(s.node, this.t, 0.25, 'sine', 3000 + Math.random() * 1500, 1500, 0.12); // ricochet ping
  }
  impact(pos, surface = 'hard') {
    if (!this.ctx) return; const s = this._spatial(pos, 0.4); if (s.dist > 50) return;
    const f = surface === 'ground' ? 600 : surface === 'metal' ? 2800 : 1600;
    this._noise(s.node, this.t, 0.07, 'bandpass', f, 1.2, 0.6);
  }
  enemyShot(pos, kind = 'bolt') {
    if (!this.ctx) return; const s = this._spatial(pos, 0.55, 0.05); if (s.dist > 120) return;
    const t = this.t;
    if (kind === 'rocket') { this._noise(s.node, t, 0.6, 'lowpass', 1500, 0.8, 0.8, 0.01, null, 200); this._tone(s.node, t, 0.5, 'sawtooth', 200, 80, 0.2); return; }
    if (kind === 'laser') { this._tone(s.node, t, 0.5, 'sawtooth', 300, 900, 0.25, 0.05); return; }
    this._tone(s.node, t, 0.13, 'sawtooth', 1500 + Math.random() * 200, 280, 0.32);
    this._tone(s.node, t, 0.1, 'square', 750, 200, 0.12);
    this._noise(s.node, t, 0.05, 'highpass', 3000, 1, 0.3);
  }
  whiz() { if (!this.ctx) return; this._noise(this.sfx, this.t, 0.15, 'bandpass', 2500, 4, 0.25, 0.05, null, 900); }
  explosion(pos, size = 1) {
    if (!this.ctx) return; const s = this._spatial(pos, 1.2 * size, 0.03);
    const t = this.t; const bus = this.ctx.createGain(); bus.gain.value = 1; bus.connect(s.node); bus.connect(this.verbSend);
    this._noise(bus, t, 1.4 * size, 'lowpass', 2500, 0.7, 1.2, 0.002, null, 80);
    this._noise(bus, t, 2.0, 'lowpass', 300, 0.5, 1.0, 0.01, this.brownBuf);
    this._tone(bus, t, 0.8, 'sine', 70, 25, 1.5);
    for (let i = 0; i < 6; i++) this._noise(bus, t + 0.05 + Math.random() * 0.5, 0.05, 'bandpass', 2000 + Math.random() * 3000, 2, 0.2);
  }
  footstep(surface = 'hard', run = false) {
    if (!this.ctx) return; const t = this.t;
    const f = surface === 'metal' ? 1800 : surface === 'grass' ? 900 : 700;
    this._noise(this.sfx, t, run ? 0.08 : 0.06, 'bandpass', f * (0.8 + Math.random() * 0.4), 1.2, run ? 0.16 : 0.1);
    this._tone(this.sfx, t, 0.05, 'sine', 90, 60, run ? 0.12 : 0.07);
  }
  land(h = 1) { if (!this.ctx) return; this._noise(this.sfx, this.t, 0.12, 'lowpass', 500, 0.7, 0.3 * h); this._tone(this.sfx, this.t, 0.12, 'sine', 80, 40, 0.4 * h); }
  slide() {
    if (!this.ctx) return; const t = this.t;
    this._noise(this.sfx, t, 0.48, 'bandpass', 1150, 0.9, 0.32, 0.02, null, 380);
    this._noise(this.sfx, t, 0.38, 'highpass', 2600, 0.8, 0.14, 0.01);
    this._tone(this.sfx, t, 0.14, 'sine', 120, 48, 0.28);
  }
  grenadePin() {
    if (!this.ctx) return; const t = this.t;
    this._tone(this.sfx, t, 0.07, 'sine', 3400, 4200, 0.16);
    this._noise(this.sfx, t + 0.03, 0.06, 'bandpass', 2400, 2.5, 0.25);
    this._noise(this.sfx, t + 0.08, 0.14, 'lowpass', 650, 0.7, 0.22);
  }
  grenadeBounce(pos) {
    if (!this.ctx) return; const s = this._spatial(pos, 0.45); if (s.dist > 45) return;
    this._tone(s.node, this.t, 0.055, 'triangle', 1850 + Math.random() * 400, 1100, 0.22);
    this._noise(s.node, this.t, 0.04, 'bandpass', 2200, 2.0, 0.22);
  }
  flashlight(on = true) {
    if (!this.ctx) return; const t = this.t;
    this._noise(this.sfx, t, 0.025, 'bandpass', on ? 2900 : 2100, 3.0, 0.24);
    this._tone(this.sfx, t, 0.03, 'square', on ? 1800 : 1250, on ? 2200 : 950, 0.07);
  }
  hurt() { if (!this.ctx) return; const t = this.t; this._tone(this.sfx, t, 0.2, 'sine', 140, 50, 0.8); this._noise(this.sfx, t, 0.15, 'lowpass', 900, 0.8, 0.5); }
  heartbeat() { if (!this.ctx) return; const t = this.t; this._tone(this.sfx, t, 0.15, 'sine', 55, 40, 0.7); this._tone(this.sfx, t + 0.22, 0.15, 'sine', 50, 38, 0.5); }
  pickup(kind = 'ammo') {
    if (!this.ctx) return; const t = this.t;
    const notes = kind === 'health' ? [523, 659, 784] : kind === 'intel' ? [659, 880, 1175, 1319] : [440, 660];
    notes.forEach((n, i) => this._tone(this.sfx, t + i * 0.06, 0.25, 'triangle', n, n, 0.18));
    if (kind === 'ammo') this.mech('magIn');
  }
  ui(kind = 'click') {
    if (!this.ctx) return; const t = this.t;
    if (kind === 'objective') { [392, 523, 659].forEach((n, i) => this._tone(this.sfx, t + i * 0.09, 0.5, 'sine', n, n, 0.15)); this._noise(this.sfx, t, 0.4, 'bandpass', 2000, 2, 0.05, 0.1); return; }
    if (kind === 'complete') { [523, 659, 784, 1047].forEach((n, i) => this._tone(this.sfx, t + i * 0.12, 0.9, 'triangle', n, n, 0.16)); return; }
    if (kind === 'alarm') { for (let i = 0; i < 3; i++) this._tone(this.sfx, t + i * 0.5, 0.4, 'square', 880, 660, 0.06); return; }
    if (kind === 'medal') { this._tone(this.sfx, t, 0.35, 'sine', 1320, 1320, 0.12); this._tone(this.sfx, t + 0.07, 0.4, 'sine', 1760, 1760, 0.1); return; }
    if (kind === 'hack') { this._tone(this.sfx, t, 0.06, 'square', 1200 + Math.random() * 800, 900, 0.03); return; }
    this._tone(this.sfx, t, 0.04, 'square', 1400, 1000, 0.05);
  }

  // ---- ambience ----
  setAmbience(kind) {
    if (!this.ctx) { this._pendingAmb = kind; return; }
    if (this.ambNodes) { const old = this.ambNodes; old.g.gain.setTargetAtTime(0, this.t, 0.5); setTimeout(() => old.stop(), 2500); }
    const c = this.ctx, g = c.createGain(); g.gain.value = 0; g.connect(this.amb); g.gain.setTargetAtTime(1, this.t, 1);
    const srcs = [];
    const loopNoise = (type, f, q, gain, buf) => {
      const s = c.createBufferSource(); s.buffer = buf || this.noiseBuf; s.loop = true;
      const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
      const gg = c.createGain(); gg.gain.value = gain; s.connect(fl); fl.connect(gg); gg.connect(g); s.start(); srcs.push(s); return { s, fl, gg };
    };
    const hum = (f, gain) => { const o = c.createOscillator(); o.frequency.value = f; const gg = c.createGain(); gg.gain.value = gain; o.connect(gg); gg.connect(g); o.start(); srcs.push(o); };
    let timer = null;
    if (kind === 'factory') { hum(50, 0.05); hum(100, 0.03); loopNoise('bandpass', 400, 0.5, 0.08); loopNoise('lowpass', 200, 0.5, 0.3, this.brownBuf); }
    else if (kind === 'city') {
      loopNoise('highpass', 1500, 0.3, 0.12); loopNoise('lowpass', 400, 0.5, 0.4, this.brownBuf); loopNoise('bandpass', 5000, 0.7, 0.05);
      timer = setInterval(() => { if (Math.random() < 0.3) this._noise(g, this.t, 1.5, 'bandpass', 300 + Math.random() * 300, 1, 0.05, 0.6); }, 1500);
    }
    else if (kind === 'camp') {
      const w = loopNoise('lowpass', 500, 0.7, 0.25, this.brownBuf);
      const lfo = c.createOscillator(); lfo.frequency.value = 0.08; const lg = c.createGain(); lg.gain.value = 250; lfo.connect(lg); lg.connect(w.fl.frequency); lfo.start(); srcs.push(lfo);
      timer = setInterval(() => { if (Math.random() < 0.25) { const f = 2500 + Math.random() * 1500; for (let i = 0; i < 3; i++) this._tone(g, this.t + i * 0.12, 0.08, 'sine', f, f * 1.2, 0.02); } }, 1200);
    }
    else if (kind === 'campus') {
      loopNoise('lowpass', 600, 0.5, 0.15, this.brownBuf);
      timer = setInterval(() => { // cicadas + birds
        if (Math.random() < 0.5) { const t = this.t, o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 4800 + Math.random() * 800; const am = c.createOscillator(); am.frequency.value = 40 + Math.random() * 30; const ag = c.createGain(); ag.gain.value = 0.5; const gg = c.createGain(); gg.gain.setValueAtTime(0.0001, t); gg.gain.linearRampToValueAtTime(0.012, t + 0.5); gg.gain.linearRampToValueAtTime(0.0001, t + 2.5); am.connect(ag); ag.connect(gg.gain); o.connect(gg); gg.connect(g); o.start(t); am.start(t); o.stop(t + 2.6); am.stop(t + 2.6); }
        if (Math.random() < 0.3) { const f = 2000 + Math.random() * 2000; for (let i = 0; i < 2; i++) this._tone(g, this.t + i * 0.15, 0.1, 'sine', f, f * 1.3, 0.025); }
      }, 1000);
    }
    this.ambNodes = { g, stop: () => { srcs.forEach((s) => { try { s.stop(); } catch (e) { /* ok */ } }); if (timer) clearInterval(timer); } };
  }

  // ---- adaptive music: pulse bass + pad, intensity follows combat ----
  setMusicKey(root = 45, mode = 'minor') { this.root = root; this.mode = mode; }
  _musicLoop() {
    const c = this.ctx; this.root = this.root || 45; let step = 0; let next = c.currentTime + 0.1;
    const bpm = 104, s16 = 60 / bpm / 4;
    const prog = [0, -4, -2, -5];
    setInterval(() => {
      if (!this.ctx) return;
      const target = (this.combat > 0.05 ? 0.6 : 0.18) * this.musicVol;
      this.music.gain.setTargetAtTime(target, c.currentTime, 1.2);
      while (next < c.currentTime + 0.2) {
        const bar = Math.floor(step / 16) % 4, s = step % 16;
        const r = this.root + prog[bar];
        const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
        if (this.combat > 0.05) {
          if (s % 2 === 0) this._tone(this.music, next, s16 * 1.6, 'sawtooth', hz(r - 12), hz(r - 12), s % 4 === 0 ? 0.14 : 0.08, 0.005);
          if (s % 4 === 2) this._noise(this.music, next, 0.04, 'highpass', 8000, 1, 0.08);
          if (s === 0 || s === 10) this._tone(this.music, next, 0.25, 'sine', 70, 35, 0.35);
          if (s === 4 || s === 12) this._noise(this.music, next, 0.12, 'bandpass', 1800, 0.8, 0.12);
        }
        if (s === 0) { // pad chord
          const third = this.mode === 'major' ? 4 : 3;
          [0, third, 7, 12].forEach((iv) => this._tone(this.music, next, s16 * 16, 'triangle', hz(r + iv), hz(r + iv), 0.035, 0.6));
        }
        next += s16; step++;
      }
    }, 50);
  }
}
