// PROTOTYPE - NOT FOR PRODUCTION
// Every sound is synthesised with Web Audio: guns, zombies (placed in 3D so you hear where they
// come from), machines, stings, the ambient drone and the music. Nothing is loaded from disk.
// Add a sound: a method here; call it through S9.sfx.<name>(...).
(function () {
  const S9 = window.S9 = window.S9 || {};
  const U = S9.util;
  const GUN = { // noise length, filter Hz, thump Hz, crack amount, volume
    pistol: { n: 0.14, f: 2600, th: 150, cr: 0.6, v: 0.7 },
    smg: { n: 0.09, f: 3200, th: 180, cr: 0.5, v: 0.5 },
    rifle: { n: 0.16, f: 2200, th: 110, cr: 0.8, v: 0.75 },
    shotgun: { n: 0.32, f: 1500, th: 70, cr: 1.0, v: 1.0 },
    sniper: { n: 0.5, f: 1800, th: 55, cr: 1.2, v: 1.0 },
    lmg: { n: 0.15, f: 1900, th: 90, cr: 0.8, v: 0.75 },
  };
  class Audio {
    constructor(audio) {
      const ac = this.ac = audio.ac; this.out = audio.out;
      this.sfx = ac.createGain(); this.sfx.connect(this.out);
      this.music = ac.createGain(); this.music.gain.value = tune.music_volume; this.music.connect(this.out);
      // a long, dark room reverb from a generated impulse
      this.verb = ac.createConvolver(); this.verb.buffer = this.impulse(2.8, 2.5);
      this.verbIn = ac.createGain(); this.verbIn.gain.value = 0.35; this.verbIn.connect(this.verb); this.verb.connect(this.sfx);
      this.noiseBuf = this.makeNoise(2);
      this.lastGrowl = 0; this.voices = 0;
      this.startAmbience();
      this.musicT = ac.currentTime + 0.5; this.beat = 0; this.intensity = 0;
    }
    impulse(sec, decay) {
      const ac = this.ac, len = Math.floor(ac.sampleRate * sec), b = ac.createBuffer(2, len, ac.sampleRate);
      for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (U.vrand() * 2 - 1) * Math.pow(1 - i / len, decay); }
      return b;
    }
    makeNoise(sec) {
      const ac = this.ac, len = Math.floor(ac.sampleRate * sec), b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = U.vrand() * 2 - 1;
      return b;
    }
    now() { return this.ac.currentTime; }
    // a destination: straight to the mix, or a 3D panner at a world position
    dest(pos, verb) {
      const ac = this.ac;
      if (!pos) { if (verb) { const s = ac.createGain(); s.connect(this.sfx); const v = ac.createGain(); v.gain.value = verb; s.connect(v).connect(this.verbIn); return s; } return this.sfx; }
      const p = ac.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 2; p.rolloffFactor = 1.3; p.maxDistance = 60;
      if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y, pos.z);
      p.connect(this.sfx); const v = ac.createGain(); v.gain.value = 0.5; p.connect(v).connect(this.verbIn);
      return p;
    }
    setListener(cam) {
      const L = this.ac.listener, p = cam.position, f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), u = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
      if (L.positionX) { L.positionX.value = p.x; L.positionY.value = p.y; L.positionZ.value = p.z; L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z; L.upX.value = u.x; L.upY.value = u.y; L.upZ.value = u.z; }
      else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); }
    }
    env(g, t, a, peak, dec, end = 0.0001) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + dec); }
    noise(dest, t, dur, type, freq, q, peak, attack = 0.002) {
      const ac = this.ac, s = ac.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
      s.playbackRate.value = 0.8 + U.vrand() * 0.4;
      const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ac.createGain(); this.env(g, t, attack, peak, dur);
      s.connect(f).connect(g).connect(dest); s.start(t, U.vrand()); s.stop(t + attack + dur + 0.05);
      return { f, g };
    }
    osc(dest, t, dur, type, f0, f1, peak, attack = 0.005) {
      const ac = this.ac, o = ac.createOscillator(); o.type = type;
      o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + attack + dur);
      const g = ac.createGain(); this.env(g, t, attack, peak, dur);
      o.connect(g).connect(dest); o.start(t); o.stop(t + attack + dur + 0.05);
      return o;
    }

    // ---- Guns -----------------------------------------------------------------------------
    shot(kind, upgraded) {
      const t = this.now(), d = this.dest(null, 0.6);
      if (kind === 'energy') {
        this.osc(d, t, 0.35, 'sawtooth', 1800, 120, 0.35); this.osc(d, t, 0.3, 'sine', 300, 2400, 0.3);
        this.noise(d, t, 0.25, 'bandpass', 4000, 2, 0.4); return;
      }
      const p = GUN[kind] || GUN.pistol;
      this.noise(d, t, p.n, 'lowpass', p.f, 0.7, p.v);
      this.noise(d, t, 0.03, 'highpass', 5000, 0.5, p.cr * 0.6);
      this.osc(d, t, p.n * 1.2, 'sine', p.th * 2, p.th * 0.5, p.v * 0.9);
      if (upgraded) this.osc(d, t, 0.25, 'square', 900, 200, 0.12);
      // a tail echoing down the halls
      this.noise(this.verbIn, t + 0.02, p.n * 3, 'lowpass', 900, 0.5, p.v * 0.4);
    }
    click() { const t = this.now(); this.noise(this.sfx, t, 0.02, 'highpass', 3000, 1, 0.3); this.osc(this.sfx, t, 0.03, 'square', 1800, 1200, 0.08); }
    magOut() { const t = this.now(); this.noise(this.sfx, t, 0.05, 'bandpass', 1800, 3, 0.35); this.osc(this.sfx, t, 0.04, 'square', 500, 300, 0.08); }
    magIn() { const t = this.now(); this.noise(this.sfx, t, 0.04, 'bandpass', 2600, 4, 0.45); this.osc(this.sfx, t + 0.02, 0.04, 'square', 900, 600, 0.12); }
    rack() { const t = this.now(); this.noise(this.sfx, t, 0.05, 'bandpass', 2200, 3, 0.4); this.noise(this.sfx, t + 0.09, 0.05, 'bandpass', 3000, 3, 0.45); }
    shell() { const t = this.now(); this.noise(this.sfx, t, 0.04, 'bandpass', 1500, 5, 0.35); }
    lowAmmo() { const t = this.now(); this.osc(this.sfx, t, 0.04, 'square', 2200, 2100, 0.06); }
    knife() { const t = this.now(); this.noise(this.sfx, t, 0.15, 'bandpass', 2500, 1, 0.35, 0.03); }
    stab() { const t = this.now(); this.noise(this.sfx, t, 0.12, 'lowpass', 600, 1, 0.6); this.osc(this.sfx, t, 0.1, 'sine', 140, 60, 0.4); }
    hitmark(kill) { const t = this.now(); this.osc(this.sfx, t, 0.04, 'square', kill ? 900 : 1700, kill ? 600 : 1600, kill ? 0.16 : 0.1); if (kill) this.osc(this.sfx, t + 0.04, 0.08, 'sine', 180, 80, 0.3); }
    headpop(pos) { const t = this.now(), d = this.dest(pos); this.noise(d, t, 0.18, 'lowpass', 900, 2, 0.9); this.osc(d, t, 0.12, 'sine', 300, 60, 0.6); }
    flesh(pos) { const t = this.now(), d = this.dest(pos); this.noise(d, t, 0.06, 'lowpass', 1200, 1, 0.35); }
    ricochet(pos) { const t = this.now(), d = this.dest(pos); this.noise(d, t, 0.05, 'highpass', 4000, 1, 0.2); }

    // ---- Zombies --------------------------------------------------------------------------
    growl(pos, kind, angry) {
      const t = this.now(); if (this.voices > 10) return; this.voices++; setTimeout(() => this.voices--, 1600);
      const d = this.dest(pos), ac = this.ac;
      const base = kind === 'skitter' ? U.vr(240, 380) : U.vr(70, 120) * (angry ? 1.3 : 1), dur = kind === 'skitter' ? U.vr(0.3, 0.6) : U.vr(0.7, 1.4);
      const o = ac.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(base, t); o.frequency.linearRampToValueAtTime(base * U.vr(0.6, 1.3), t + dur);
      const lfo = ac.createOscillator(); lfo.frequency.value = U.vr(6, 14); const lg = ac.createGain(); lg.gain.value = base * 0.15; lfo.connect(lg).connect(o.frequency);
      const f1 = ac.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = U.vr(400, 800); f1.Q.value = 3;
      const f2 = ac.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = U.vr(900, 1600); f2.Q.value = 4;
      const g = ac.createGain(); this.env(g, t, 0.08, angry ? 0.9 : 0.6, dur);
      o.connect(f1).connect(g); o.connect(f2).connect(g); g.connect(d);
      this.noise(d, t, dur * 0.8, 'bandpass', 700, 1, 0.15, 0.1);
      o.start(t); lfo.start(t); o.stop(t + dur + 0.2); lfo.stop(t + dur + 0.2);
    }
    swipe(pos) { const t = this.now(), d = this.dest(pos); this.noise(d, t, 0.12, 'bandpass', 1400, 1, 0.5, 0.02); }
    hurt() { const t = this.now(); this.osc(this.sfx, t, 0.25, 'sine', 110, 40, 0.8); this.noise(this.sfx, t, 0.15, 'lowpass', 500, 1, 0.6); }
    heartbeat() { const t = this.now(); this.osc(this.sfx, t, 0.12, 'sine', 60, 40, 0.5); this.osc(this.sfx, t + 0.22, 0.12, 'sine', 55, 38, 0.35); }
    tearBoard(pos) { const t = this.now(), d = this.dest(pos); this.noise(d, t, 0.2, 'bandpass', 900, 2, 0.9); this.noise(d, t + 0.05, 0.08, 'highpass', 2500, 1, 0.4); this.osc(d, t, 0.15, 'square', 220, 90, 0.12); }
    nail(pos) { const t = this.now(), d = this.dest(pos); for (let i = 0; i < 2; i++) { this.noise(d, t + i * 0.12, 0.04, 'bandpass', 3200, 6, 0.6); this.osc(d, t + i * 0.12, 0.05, 'square', 1400, 900, 0.08); } }
    emerge(pos) { const t = this.now(), d = this.dest(pos); this.noise(d, t, 0.8, 'lowpass', 400, 1, 0.7, 0.1); }
    footstep(pos, heavy) { const t = this.now(), d = this.dest(pos); this.noise(d, t, 0.06, 'lowpass', heavy ? 300 : 600, 1, heavy ? 0.35 : 0.2); }
    scream() { // far away, somewhere in the facility
      const t = this.now(), ang = U.vrand() * Math.PI * 2, cam = this.lastCam || { x: 0, y: 0, z: 0 };
      const d = this.dest({ x: cam.x + Math.cos(ang) * 25, y: cam.y, z: cam.z + Math.sin(ang) * 25 });
      const o = this.osc(d, t, 1.6, 'sawtooth', U.vr(500, 800), U.vr(250, 400), 0.25, 0.3);
      this.noise(this.verbIn, t, 1.5, 'bandpass', 1200, 2, 0.15, 0.3);
    }

    // ---- World -----------------------------------------------------------------------------
    buy() { const t = this.now(); this.noise(this.sfx, t, 0.06, 'bandpass', 2000, 3, 0.5); this.osc(this.sfx, t + 0.05, 0.25, 'triangle', 1320, 1320, 0.25); this.osc(this.sfx, t + 0.12, 0.3, 'triangle', 1760, 1760, 0.2); }
    deny() { const t = this.now(); this.osc(this.sfx, t, 0.25, 'square', 120, 110, 0.15); }
    door(pos) { const t = this.now(), d = this.dest(pos); this.noise(d, t, 1.2, 'lowpass', 250, 1, 0.9, 0.05); this.osc(d, t, 1.0, 'sawtooth', 60, 40, 0.15); }
    wallBreak(pos) { const t = this.now(), d = this.dest(pos); this.noise(d, t, 1.4, 'lowpass', 600, 1, 1.0, 0.01); this.noise(d, t + 0.1, 0.6, 'bandpass', 1800, 1, 0.4); }
    powerOn() {
      const t = this.now(), d = this.dest(null, 1);
      this.noise(d, t, 0.3, 'lowpass', 300, 1, 1.0); this.osc(d, t + 0.2, 3, 'sawtooth', 30, 120, 0.3, 1.5); this.osc(d, t + 0.2, 3, 'sine', 60, 60, 0.35, 1.5);
      for (let i = 0; i < 6; i++) this.noise(d, t + 0.6 + i * 0.35, 0.08, 'bandpass', 1200, 5, 0.6);
    }
    hum(pos, on) { // a machine's hum, started once
      const ac = this.ac, d = this.dest(pos), o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sawtooth'; o.frequency.value = 60; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180;
      g.gain.value = 0.05; o.connect(f).connect(g).connect(d); o.start();
    }
    drink(colourIndex) { // a short, original jingle per machine, then a gulp
      const t = this.now(), scale = [0, 3, 5, 7, 10, 12];
      const base = 220 * Math.pow(2, (colourIndex * 2) / 12);
      for (let i = 0; i < 5; i++) { const n = scale[(i * (colourIndex + 2)) % scale.length]; this.osc(this.sfx, t + i * 0.13, 0.22, 'triangle', base * Math.pow(2, n / 12), base * Math.pow(2, n / 12), 0.2); }
      for (let i = 0; i < 3; i++) this.osc(this.sfx, t + 0.8 + i * 0.22, 0.12, 'sine', 300, 120, 0.4);
    }
    crateOpen(pos) {
      const t = this.now(), d = this.dest(pos);
      this.noise(d, t, 0.6, 'bandpass', 500, 3, 0.6, 0.1);
      const tune = [0, 7, 3, 8, 7, 3, 2, 0, -5, 0]; // a cracked music-box waltz
      tune.forEach((n, i) => this.osc(d, t + 0.2 + i * 0.27, 0.5, 'sine', 880 * Math.pow(2, n / 12), 880 * Math.pow(2, n / 12), 0.18));
    }
    crateTick(pos) { const t = this.now(), d = this.dest(pos); this.noise(d, t, 0.02, 'highpass', 3000, 1, 0.15); }
    crateMove(pos) { const t = this.now(), d = this.dest(pos); this.osc(d, t, 2.0, 'sawtooth', 200, 40, 0.3, 0.2); this.noise(d, t, 1.8, 'lowpass', 500, 1, 0.6, 0.3); }
    forge(pos) { const t = this.now(), d = this.dest(pos); for (let i = 0; i < 4; i++) { this.noise(d, t + i * 0.7, 0.2, 'lowpass', 400, 1, 1.0); this.osc(d, t + i * 0.7, 0.3, 'square', 80, 50, 0.2); } this.osc(d, t, 3, 'sine', 200, 1600, 0.15, 2.5); }
    powerupSpawn(pos) { const t = this.now(), d = this.dest(pos); [0, 4, 7, 12].forEach((n, i) => this.osc(d, t + i * 0.06, 0.5, 'triangle', 660 * Math.pow(2, n / 12), 660 * Math.pow(2, n / 12), 0.15)); }
    powerupGrab() { const t = this.now(); [12, 7, 4, 0, 12, 19].forEach((n, i) => this.osc(this.sfx, t + i * 0.05, 0.6, 'sawtooth', 220 * Math.pow(2, n / 12), 220 * Math.pow(2, n / 12), 0.1)); this.noise(this.sfx, t, 0.6, 'bandpass', 3000, 1, 0.2, 0.05); }
    boom(pos) { const t = this.now(), d = this.dest(pos); this.noise(d, t, 1.2, 'lowpass', 500, 0.7, 1.4); this.osc(d, t, 0.8, 'sine', 90, 25, 1.2); this.noise(this.verbIn, t, 1.5, 'lowpass', 300, 0.5, 0.8); }
    bounce(pos) { const t = this.now(), d = this.dest(pos); this.noise(d, t, 0.03, 'bandpass', 2000, 5, 0.3); }
    pin() { const t = this.now(); this.noise(this.sfx, t, 0.03, 'highpass', 4000, 1, 0.3); this.osc(this.sfx, t, 0.08, 'triangle', 2400, 2600, 0.08); }
    zap(pos) { const t = this.now(), d = this.dest(pos); this.noise(d, t, 0.2, 'bandpass', 5000, 1, 0.4); this.osc(d, t, 0.15, 'sawtooth', 2000, 400, 0.12); }
    reel() { const t = this.now(); this.osc(this.sfx, t, 0.4, 'triangle', 523, 784, 0.2); this.osc(this.sfx, t + 0.15, 0.5, 'triangle', 784, 1046, 0.15); }
    transmission(sec) { // radio static with a far, broken voice-like tone
      const t = this.now();
      this.noise(this.sfx, t, sec, 'bandpass', 2500, 0.8, 0.2, 0.3);
      for (let i = 0; i < sec * 3; i++) this.osc(this.sfx, t + i / 3, 0.25, 'sawtooth', U.vr(140, 220), U.vr(120, 200), 0.05);
    }

    // ---- Stings -----------------------------------------------------------------------------
    roundStart(n) {
      const t = this.now(), d = this.dest(null, 1.2);
      const chord = [0, 3, 7, 10];
      chord.forEach((c, i) => { const f = 55 * Math.pow(2, c / 12); this.osc(d, t + i * 0.05, 2.6, 'sawtooth', f, f * 0.98, 0.12, 0.4); this.osc(d, t + i * 0.05, 2.6, 'sawtooth', f * 2.005, f * 1.99, 0.06, 0.4); });
      this.noise(d, t, 0.4, 'lowpass', 200, 1, 0.9); this.osc(d, t, 3.5, 'sine', 880, 870, 0.05, 0.02); // a bell
    }
    roundEnd() {
      const t = this.now(), d = this.dest(null, 1.2);
      [12, 10, 7, 3, 0].forEach((c, i) => { const f = 110 * Math.pow(2, c / 12); this.osc(d, t + i * 0.18, 1.2, 'triangle', f, f, 0.2, 0.05); });
      this.osc(d, t + 0.9, 2.5, 'sawtooth', 55, 52, 0.15, 0.3);
    }
    mutantRound() {
      const t = this.now(), d = this.dest(null, 1.5);
      for (let i = 0; i < 3; i++) this.osc(d, t + i * 1.0, 0.9, 'sawtooth', 300, 900, 0.18, 0.4); // a siren
      this.osc(d, t, 3.5, 'sawtooth', 40, 30, 0.3, 0.5);
    }
    gameOver() { const t = this.now(), d = this.dest(null, 1.5); [0, -1, -5, -12].forEach((c, i) => { const f = 110 * Math.pow(2, c / 12); this.osc(d, t + i * 0.5, 2.5, 'sawtooth', f, f * 0.97, 0.15, 0.3); }); }
    menuMove() { const t = this.now(); this.osc(this.sfx, t, 0.05, 'triangle', 660, 660, 0.08); }
    menuPick() { const t = this.now(); this.osc(this.sfx, t, 0.12, 'triangle', 440, 880, 0.12); }

    // ---- Ambience and music --------------------------------------------------------------------
    startAmbience() {
      const ac = this.ac;
      const s = ac.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180;
      const g = ac.createGain(); g.gain.value = 0.12; s.connect(f).connect(g).connect(this.music); s.start();
      const o1 = ac.createOscillator(), o2 = ac.createOscillator(); o1.type = 'sine'; o2.type = 'sine'; o1.frequency.value = 41.2; o2.frequency.value = 41.7;
      const og = ac.createGain(); og.gain.value = 0.14; o1.connect(og); o2.connect(og); og.connect(this.music); o1.start(); o2.start();
      this.drone = og;
    }
    // called every frame: schedules the next notes of a slow, uneasy minor progression
    updateMusic(intensity, camPos) {
      this.lastCam = camPos; this.intensity = intensity;
      this.music.gain.value = tune.music_volume;
      const ac = this.ac, beatLen = 60 / (64 + intensity * 30);
      while (this.musicT < ac.currentTime + 0.3) {
        const t = this.musicT, b = this.beat++;
        const prog = [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -1, 2]], ch = prog[Math.floor(b / 16) % 4];
        const root = 110;
        if (b % 16 === 0) ch.forEach(c => { const f = root * Math.pow(2, c / 12); this.osc(this.music, t, beatLen * 15, 'triangle', f / 2, f / 2, 0.05, beatLen * 3); });
        if (b % 4 === 2 && U.vrand() < 0.55) { const n = ch[Math.floor(U.vrand() * 3)] + 12 + (U.vrand() < 0.3 ? 12 : 0); const f = root * Math.pow(2, n / 12); this.osc(this.music, t, beatLen * 3, 'sine', f, f, 0.06, 0.01); }
        if (intensity > 0.3 && b % 2 === 0) this.osc(this.music, t, 0.18, 'sine', 70, 40, 0.18 * intensity, 0.003); // pulse
        if (intensity > 0.7 && b % 4 === 3) this.noise(this.music, t, 0.08, 'highpass', 6000, 1, 0.05);
        this.musicT += beatLen;
      }
    }
  }
  S9.Audio = Audio;
})();
