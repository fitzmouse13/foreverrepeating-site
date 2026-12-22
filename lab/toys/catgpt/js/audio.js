/**
 * CATGPT Mk.II — Fused Procedural Web Audio Synthesizer
 * Zero external assets. Combines:
 *   - Spatial dual-bus routing:
 *       mechBus -> master (external hardware: switch, hinges, servo, odometer, knocks)
 *       catBus  -> dynamic muffle LPF (560Hz..18kHz tied to hatch angle) -> master
 *       roomBus -> procedural stereo convolution reverb glued into one desktop enclosure
 *   - White, pink, and brown pre-generated noise buffers
 *   - Continuous physics-driven servo motor & gear-grit voice
 *   - Tactile mechanical foley (switch detent + metal partials + relay, latch release/snap,
 *     resonant hinge creak, lid thunk, paw swish, claw glint, pad hit, odometer ratchet, cabinet knock)
 *   - 3-formant glottal cat voice synthesizer (chirp, mrrp, huh?, meow, grumble, huff, sigh, hiss,
 *     chatter, drifting 24.5Hz purr, and 7-tier escalating post-defeat commentary bank)
 */
(function (global) {
  'use strict';

  const EPS = 0.0001;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];

  // Stereo layout matching Mk.II chassis: hatch/cat on LEFT (-), switch on RIGHT (+)
  const PAN_HATCH = -0.24;
  const PAN_CAT = -0.22;
  const PAN_SWITCH = 0.28;
  const PAN_ODO = 0.16;

  class CatAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.mechBus = null;
      this.catIn = null;
      this.muffle = null;
      this.catOut = null;
      this.roomIn = null;
      this.buf = null;
      this.servo = null;
      this._purr = null;

      this.muted = false;
      this.volume = 0.85;
      this.openness = 0;
      this._initialized = false;
      this._unlocked = false;
    }

    /**
     * Must be called inside a user gesture (pointerdown / touchstart / keydown).
     * Configures iPadOS/iOS AudioSession ('playback') so Silent Mode does not mute
     * the synth, creates/resumes AudioContext (including 'interrupted' state),
     * and plays a 1-sample silent buffer to unlock WebKit audio output.
     */
    unlock() {
      // iOS / iPadOS 17+ WebKit: play through hardware Silent Mode switch
      if (typeof navigator !== 'undefined' && 'audioSession' in navigator && navigator.audioSession) {
        try {
          if (navigator.audioSession.type !== 'playback') {
            navigator.audioSession.type = 'playback';
          }
        } catch (_) { /* ignore unsupported or restricted audioSession */ }
      }

      if (!this._initialized) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx({ latencyHint: 'interactive' });
        this._buildMasterGraph();
        this._initialized = true;
      }

      if (!this.ctx) return;

      const needsResume = this.ctx.state !== 'running';
      if (needsResume && typeof this.ctx.resume === 'function') {
        this.ctx.resume().catch(() => {});
      }

      // WebKit unlock: trigger a 1-sample silent buffer synchronously within the gesture
      if (!this._unlocked || needsResume) {
        try {
          const silent = this.ctx.createBuffer(1, 1, this.ctx.sampleRate || 22050);
          const src = this.ctx.createBufferSource();
          src.buffer = silent;
          src.connect(this.ctx.destination);
          src.start(0);
          this._unlocked = true;
        } catch (_) { /* noop */ }
      }
    }

    setMuted(muted) {
      this.muted = !!muted;
      if (this.master && this.ctx) {
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, now, 0.025);
      }
    }

    /** 0 = closed box (muffled 560Hz), 1 = hatch wide open (bright 18kHz) */
    setOpenness(x) {
      this.openness = clamp(x, 0, 1);
      if (!this.ctx || !this.muffle) return;
      const freq = 560 * Math.pow(2, this.openness * 5.0);
      this.muffle.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.03);
    }

    _ready() {
      if (this.muted) return false;
      if (!this._initialized) this.unlock();
      if (!this.ctx) return false;
      if (this.ctx.state !== 'running') {
        if (typeof this.ctx.resume === 'function') {
          this.ctx.resume().catch(() => {});
        }
        // Allow scheduling on the first unlocking gesture while resume() resolves
        if (!this._unlocked) return false;
      }
      return true;
    }

    _t(t) {
      return t == null ? this.ctx.currentTime + 0.004 : Math.max(t, this.ctx.currentTime);
    }

    _buildMasterGraph() {
      const c = this.ctx;

      // Soft limiter / compressor so rapid spam-clicking never clips
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 16;
      comp.ratio.value = 5.5;
      comp.attack.value = 0.003;
      comp.release.value = 0.16;

      this.master = c.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(comp);
      comp.connect(c.destination);

      // External mechanical bus
      this.mechBus = c.createGain();
      this.mechBus.connect(this.master);

      // Interior cat bus with hatch-coupled dynamic muffle low-pass filter
      this.catIn = c.createGain();
      this.muffle = c.createBiquadFilter();
      this.muffle.type = 'lowpass';
      this.muffle.Q.value = 0.65;
      this.muffle.frequency.value = 620;
      this.catOut = c.createGain();
      this.catOut.gain.value = 0.92;
      this.catIn.connect(this.muffle);
      this.muffle.connect(this.catOut);
      this.catOut.connect(this.master);

      // Warm desktop-room stereo convolution reverb
      this.roomIn = c.createGain();
      const room = c.createConvolver();
      room.buffer = this._createRoomImpulse(0.42, 2.8);
      const roomOut = c.createGain();
      roomOut.gain.value = 0.24;
      this.roomIn.connect(room);
      room.connect(roomOut);
      roomOut.connect(this.master);

      // Cat interior naturally excites the room slightly once it passes the lid muffle
      const catRoomSend = c.createGain();
      catRoomSend.gain.value = 0.32;
      this.catOut.connect(catRoomSend);
      catRoomSend.connect(this.roomIn);

      // Pre-generate 2 seconds of white, pink (Paul Kellet), and brown noise
      const sr = c.sampleRate;
      const n = sr * 2;
      const white = c.createBuffer(1, n, sr);
      const pink = c.createBuffer(1, n, sr);
      const brown = c.createBuffer(1, n, sr);
      const w = white.getChannelData(0);
      const p = pink.getChannelData(0);
      const b = brown.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
      for (let i = 0; i < n; i++) {
        const x = Math.random() * 2 - 1;
        w[i] = x;
        b0 = 0.99886 * b0 + x * 0.0555179;
        b1 = 0.99332 * b1 + x * 0.0750759;
        b2 = 0.96900 * b2 + x * 0.1538520;
        b3 = 0.86650 * b3 + x * 0.3104856;
        b4 = 0.55000 * b4 + x * 0.5329522;
        b5 = -0.7616 * b5 - x * 0.0168980;
        p[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + x * 0.5362) * 0.11;
        b6 = x * 0.115926;
        last = (last + 0.02 * x) / 1.02;
        b[i] = last * 3.5;
      }
      this.buf = { white, pink, brown };

      this._buildServo();
    }

    _createRoomImpulse(duration, decay) {
      const c = this.ctx;
      const n = Math.floor(c.sampleRate * duration);
      const buf = c.createBuffer(2, n, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < n; i++) {
          lp += (Math.random() * 2 - 1 - lp) * 0.45;
          d[i] = lp * Math.pow(1 - i / n, decay);
        }
      }
      return buf;
    }

    _out(bus, pan, send) {
      const c = this.ctx;
      const g = c.createGain();
      let tail = g;
      if (pan && c.createStereoPanner) {
        const p = c.createStereoPanner();
        p.pan.value = clamp(pan, -1, 1);
        g.connect(p);
        tail = p;
      }
      tail.connect(bus === 'cat' ? this.catIn : this.mechBus);
      if (send && bus !== 'cat') {
        const s = c.createGain();
        s.gain.value = send;
        tail.connect(s);
        s.connect(this.roomIn);
      }
      return g;
    }

    _noiseSrc(type) {
      const s = this.ctx.createBufferSource();
      s.buffer = this.buf[type || 'white'];
      s.loop = true;
      return s;
    }

    // ---- Low-level synthesis primitives ------------------------------------------------

    _noise(t, o) {
      const c = this.ctx;
      t = this._t(t);
      const dur = o.dur || 0.05;
      const atk = o.attack || 0.001;
      const src = this._noiseSrc(o.type);
      const f = c.createBiquadFilter();
      f.type = o.ft || 'bandpass';
      f.Q.value = o.q || 1;
      f.frequency.setValueAtTime(o.f || 3000, t);
      if (o.f2) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t + dur);

      const g = c.createGain();
      g.gain.setValueAtTime(EPS, t);
      g.gain.exponentialRampToValueAtTime(Math.max(EPS * 2, o.gain || 0.3), t + atk);
      if (o.peakAt) {
        g.gain.exponentialRampToValueAtTime(Math.max(EPS * 2, o.gain || 0.3), t + o.peakAt);
      }
      g.gain.exponentialRampToValueAtTime(EPS, t + dur);

      src.connect(f);
      f.connect(g);
      g.connect(this._out(o.bus, o.pan, o.send));
      src.start(t, Math.random() * 1.4);
      src.stop(t + dur + 0.05);
    }

    _tone(t, o) {
      const c = this.ctx;
      t = this._t(t);
      const dur = o.dur || 0.1;
      const atk = o.attack || 0.002;
      const osc = c.createOscillator();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(o.f, t);
      if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(10, o.f2), t + dur);

      const g = c.createGain();
      g.gain.setValueAtTime(EPS, t);
      g.gain.exponentialRampToValueAtTime(Math.max(EPS * 2, o.gain || 0.2), t + atk);
      g.gain.exponentialRampToValueAtTime(EPS, t + dur);

      let node = osc;
      if (o.lp) {
        const lp = c.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = o.lp;
        osc.connect(lp);
        node = lp;
      }
      node.connect(g);
      g.connect(this._out(o.bus, o.pan, o.send));
      osc.start(t);
      osc.stop(t + dur + 0.05);
    }

    /** Struck-metal partial cluster */
    _ring(t, freqs, decay, gain, o = {}) {
      freqs.forEach((f, i) => {
        this._tone(t, {
          f,
          dur: decay * (1 - i * 0.18),
          gain: gain / (1 + i * 0.8),
          attack: 0.0008,
          pan: o.pan,
          bus: o.bus,
          send: o.send
        });
      });
    }

    // ---- Continuous physics-driven servo voice -----------------------------------------

    _buildServo() {
      const c = this.ctx;
      const o1 = c.createOscillator();
      o1.type = 'sawtooth';
      o1.frequency.value = 220;
      const o2 = c.createOscillator();
      o2.type = 'square';
      o2.frequency.value = 223;
      const lfo = c.createOscillator();
      lfo.frequency.value = 34;
      const lfoG = c.createGain();
      lfoG.gain.value = 8;
      lfo.connect(lfoG);
      lfoG.connect(o1.frequency);
      lfoG.connect(o2.frequency);

      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 880;
      bp.Q.value = 2.2;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2500;

      const mix = c.createGain();
      mix.gain.value = 0.5;
      const g = c.createGain();
      g.gain.value = 0;

      o1.connect(mix);
      o2.connect(mix);
      mix.connect(bp);
      bp.connect(lp);
      lp.connect(g);

      // Subtle gear grit
      const n = this._noiseSrc('white');
      const nb = c.createBiquadFilter();
      nb.type = 'bandpass';
      nb.frequency.value = 2250;
      nb.Q.value = 3;
      const ng = c.createGain();
      ng.gain.value = 0;
      n.connect(nb);
      nb.connect(ng);

      const out = this._out('mech', PAN_HATCH, 0.1);
      g.connect(out);
      ng.connect(out);

      o1.start();
      o2.start();
      lfo.start();
      n.start();
      this.servo = { o1, o2, lfo, bp, g, ng };
    }

    /** Called every animation frame with hatch/paw motion energy [0..1] and pitch in Hz */
    setServo(level, pitch) {
      if (!this.ctx || !this.servo || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime;
      const s = this.servo;
      const lv = this.muted ? 0 : clamp(level, 0, 1);
      const hz = clamp(pitch || 220, 120, 540);
      s.g.gain.setTargetAtTime(lv * lv * 0.055, t, 0.025);
      s.ng.gain.setTargetAtTime(lv * 0.024, t, 0.03);
      s.o1.frequency.setTargetAtTime(hz, t, 0.04);
      s.o2.frequency.setTargetAtTime(hz * 1.005, t, 0.04);
      s.bp.frequency.setTargetAtTime(hz * 3.4, t, 0.05);
      s.lfo.frequency.setTargetAtTime(24 + lv * 38, t, 0.1);
    }

    // ---- MECHANICAL VOCABULARY ---------------------------------------------------------

    /** Heavy machined toggle switch snap + struck metal partials + spring twang + relay */
    playSwitchFlip(toOn, intensity = 1.0) {
      if (!this._ready()) return;
      const t = this._t();
      const s = clamp(intensity, 0.45, 1.45);
      const pan = PAN_SWITCH;

      // 1. Crisp high-pass mechanical detent transient
      this._noise(t, { dur: 0.015, ft: 'highpass', f: 2800, f2: 6400, gain: 0.42 * s, pan, send: 0.14 });
      this._noise(t + 0.001, { dur: 0.028, f: toOn ? 2450 : 1750, q: 3.6, gain: 0.30 * s, pan });

      // 2. Struck machined metal partial cluster
      this._ring(t, toOn ? [2150, 3380, 5300] : [1720, 2860, 4550], 0.065, 0.14 * s, { pan, send: 0.22 });

      // 3. Machined bat clack + delayed spring over-center twang
      this._tone(t, { f: toOn ? 1560 : 1200, f2: toOn ? 840 : 610, dur: 0.026, gain: 0.15 * s, type: 'triangle', pan });
      this._tone(t + 0.007, { f: toOn ? 2320 : 1920, f2: 960, dur: 0.036, gain: 0.08 * s, type: 'sine', pan });

      // 4. Aluminum-and-mahogany chassis thump
      this._tone(t, { f: toOn ? 180 : 145, f2: toOn ? 88 : 54, dur: 0.075, gain: 0.30 * s, type: 'sine', pan, send: 0.15 });

      // 5. Internal relay noticing switch-ON
      if (toOn) {
        this.relay(t + 0.045);
      }
    }

    /** Internal relay click inside the chassis noticing it was turned ON */
    relay(at) {
      if (!this._ready()) return;
      const t = this._t(at);
      this._noise(t, { dur: 0.012, f: 2600, q: 3, gain: 0.16, pan: 0.04 });
      this._tone(t, { f: 420, f2: 260, dur: 0.028, gain: 0.09, type: 'square', lp: 1400, pan: 0.04 });
      this._noise(t + 0.052, { dur: 0.01, f: 3200, q: 3, gain: 0.11, pan: 0.04 });
    }

    /** Hatch latch unclick + optional resonant creak + brushed slide */
    playHatchOpen(speed = 1.0) {
      if (!this._ready()) return;
      const t = this._t();
      const sp = clamp(speed, 0.35, 2.4);

      this.latchRelease(t);

      // Slow / sneaky / lazy openings get a delicious resonant brass hinge creak!
      if (sp < 0.85) {
        this.creak(0.55 / Math.max(0.45, sp), 1, t + 0.02);
      }

      // Brushed aluminum & hinge glide
      const dur = Math.max(0.08, 0.22 / Math.max(0.45, sp));
      this._tone(t + 0.01, {
        f: 210 * sp,
        f2: 340 * sp,
        dur,
        gain: 0.026 * Math.min(1.4, sp),
        type: 'sawtooth',
        lp: 1200,
        pan: PAN_HATCH,
        send: 0.2
      });
    }

    latchRelease(at) {
      if (!this._ready()) return;
      const t = this._t(at);
      this._noise(t, { dur: 0.02, f: 1850, q: 5, gain: 0.24, pan: PAN_HATCH });
      this._ring(t, [880, 1560], 0.075, 0.10, { pan: PAN_HATCH, send: 0.15 });
      this._tone(t, { f: 160, f2: 88, dur: 0.06, gain: 0.16, pan: PAN_HATCH });
    }

    latchSnap(at) {
      if (!this._ready()) return;
      const t = this._t(at);
      this._noise(t, { dur: 0.012, ft: 'highpass', f: 3000, gain: 0.28, pan: PAN_HATCH });
      this._ring(t, [2600, 4100], 0.05, 0.10, { pan: PAN_HATCH });
      this._tone(t, { f: 210, f2: 120, dur: 0.05, gain: 0.16, pan: PAN_HATCH });
    }

    creak(dur = 0.65, dir = 1, at) {
      if (!this._ready()) return;
      const c = this.ctx;
      const t = this._t(at);
      const src = this._noiseSrc('white');
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 26;
      const a = dir > 0 ? 620 : 1300;
      const b = dir > 0 ? 1350 : 700;
      f.frequency.setValueAtTime(a, t);
      f.frequency.linearRampToValueAtTime(b, t + dur);

      const wob = c.createOscillator();
      wob.frequency.value = 17;
      const wg = c.createGain();
      wg.gain.value = 55;
      wob.connect(wg);
      wg.connect(f.frequency);

      const g = c.createGain();
      g.gain.setValueAtTime(EPS, t);
      g.gain.exponentialRampToValueAtTime(0.055, t + dur * 0.2);
      g.gain.exponentialRampToValueAtTime(0.032, t + dur * 0.72);
      g.gain.exponentialRampToValueAtTime(EPS, t + dur);

      src.connect(f);
      f.connect(g);
      g.connect(this._out('mech', PAN_HATCH, 0.12));
      src.start(t, Math.random());
      wob.start(t);
      src.stop(t + dur + 0.05);
      wob.stop(t + dur + 0.05);
    }

    /** Lid closing — scales from felt-damped clack + latch snap to angry mahogany/aluminum slam */
    playHatchClose(slamIntensity = 0.45) {
      if (!this._ready()) return;
      const t = this._t();
      const s = clamp(slamIntensity, 0.25, 1.4);
      const pan = PAN_HATCH;

      // Woody/aluminum body impact
      this._tone(t, { f: 125 + s * 55, f2: 42, dur: 0.14 + s * 0.04, gain: 0.40 * s, type: 'triangle', pan, send: 0.22 });
      this._noise(t, { dur: 0.065, ft: 'lowpass', f: 1350, f2: 280, q: 0.7, gain: 0.36 * s, pan });
      this._noise(t, { dur: 0.03, f: 2800, q: 1.5, gain: 0.18 * s, pan });
      this._ring(t, [640, 1190, 1830], 0.12, 0.085 * s, { pan, send: 0.2 });

      if (s > 0.72) {
        // Heavy bounce rattle on angry slams
        this._tone(t + 0.048, { f: 145, f2: 52, dur: 0.05, gain: 0.14 * s, pan, send: 0.15 });
      } else {
        // Crisp mechanical latch snap on polite closes
        this.latchSnap(t + 0.03);
      }
    }

    /** Paw swish through the air (dir: +1 out toward switch, -1 retracting) */
    swish(dir = 1, power = 0.75) {
      if (!this._ready()) return;
      const t = this._t();
      const p = clamp(power, 0.2, 1.3);
      const d = 0.13 + 0.06 * (1 - Math.min(1, p));
      const a = dir > 0 ? 420 : 2800;
      const b = dir > 0 ? 2800 : 420;
      this._noise(t, { dur: d, f: a, f2: b, q: 1.1, gain: 0.24 * p, peakAt: d * 0.45, attack: d * 0.38, pan: dir > 0 ? 0.1 : -0.15, send: 0.14 });
      this._noise(t, { dur: d * 0.8, type: 'pink', ft: 'lowpass', f: 880, f2: 280, gain: 0.16 * p, attack: d * 0.3 });
    }

    /** Subtle metallic/keratin glint when claws unsheathe */
    claw() {
      if (!this._ready()) return;
      const t = this._t();
      this._noise(t, { dur: 0.085, ft: 'highpass', f: 3500, f2: 8400, q: 2, gain: 0.065, pan: 0.05 });
      this._ring(t + 0.01, [4200, 6100], 0.04, 0.022, { pan: 0.05 });
    }

    /** Soft, insulting paw-pad thud meeting the toggle switch */
    hit(power = 0.7) {
      if (!this._ready()) return;
      const t = this._t();
      const p = clamp(power, 0.15, 1.4);
      this._tone(t, { f: 150, f2: 60, dur: 0.1, gain: 0.28 * p, pan: PAN_SWITCH });
      this._noise(t, { dur: 0.048, ft: 'lowpass', f: 880, q: 0.7, gain: 0.24 * p, pan: PAN_SWITCH });
    }

    /** Multi-tick mechanical drum odometer ratchet + settle thump */
    playOdometerClick(steps = 1) {
      if (!this._ready()) return;
      const t = this._t();
      const n = clamp(steps || 1, 1, 4);
      for (let i = 0; i < n; i++) {
        const at = t + i * 0.032;
        this._noise(at, { dur: 0.01, f: 3500, q: 3, gain: 0.11, pan: PAN_ODO });
        this._tone(at, { f: 2400 - i * 80, dur: 0.012, gain: 0.026, pan: PAN_ODO });
      }
      this._tone(t + 0.02 + n * 0.032, { f: 680, f2: 410, dur: 0.028, gain: 0.065, type: 'triangle', pan: PAN_ODO });
    }

    /** User rapping/knocking on the wooden-and-aluminum cabinet */
    knock() {
      if (!this._ready()) return;
      const t = this._t();
      this._tone(t, { f: 210, f2: 118, dur: 0.075, gain: 0.34, pan: 0, send: 0.18 });
      this._noise(t, { dur: 0.03, f: 1120, q: 1.4, gain: 0.28, pan: 0 });
      this._ring(t, [380, 760], 0.1, 0.05, { pan: 0, send: 0.15 });
    }

    /** Lever resisting while locked (the cat currently owns the switch) */
    denied() {
      if (!this._ready()) return;
      const t = this._t();
      this._noise(t, { dur: 0.02, f: 1900, q: 3, gain: 0.16, pan: PAN_SWITCH });
      this._tone(t, { f: 330, f2: 200, dur: 0.05, gain: 0.14, pan: PAN_SWITCH, type: 'triangle' });
      this._tone(t + 0.06, { f: 300, f2: 190, dur: 0.05, gain: 0.08, pan: PAN_SWITCH, type: 'triangle' });
    }

    /** Flying fake cursor bouncing off viewport edges */
    plink(v = 600) {
      if (!this._ready()) return;
      const t = this._t();
      const s = clamp(v / 900, 0.2, 1);
      this._tone(t, { f: rand(1500, 2300), f2: 900, dur: 0.07, gain: 0.08 * s, type: 'triangle' });
      this._noise(t, { dur: 0.012, f: 4200, q: 2, gain: 0.07 * s });
    }

    /** Flying fake cursor popping back into existence */
    pop() {
      if (!this._ready()) return;
      const t = this._t();
      this._tone(t, { f: 380, f2: 900, dur: 0.06, gain: 0.12, type: 'sine' });
      this._noise(t, { dur: 0.01, f: 4000, q: 2, gain: 0.05 });
    }

    /** Heavy irritated thump from inside the box (muffled through catBus) */
    thump(power = 0.75) {
      if (!this._ready()) return;
      const t = this._t();
      const p = clamp(power, 0.2, 1.3);
      this._tone(t, { f: 98, f2: 38, dur: 0.25, gain: 0.48 * p, bus: 'cat', pan: PAN_CAT });
      this._noise(t, { dur: 0.09, ft: 'lowpass', f: 380, q: 0.7, gain: 0.42 * p, bus: 'cat', pan: PAN_CAT, type: 'brown' });
      this._tone(t + 0.01, { f: 190, f2: 110, dur: 0.07, gain: 0.10 * p, type: 'triangle', pan: PAN_CAT });
    }

    /** Soft furry rustling inside the box */
    rustle() {
      if (!this._ready()) return;
      const t = this._t();
      const n = 3 + ((Math.random() * 4) | 0);
      let at = 0;
      for (let i = 0; i < n; i++) {
        at += rand(0.03, 0.11);
        this._noise(t + at, {
          dur: rand(0.04, 0.12),
          f: rand(1800, 5200),
          q: rand(0.6, 1.6),
          gain: rand(0.03, 0.085),
          bus: 'cat',
          attack: 0.015,
          pan: PAN_CAT,
          type: 'pink'
        });
      }
    }

    /** Muffled shifting/thumping inside the wooden box */
    playBoxShift() {
      if (!this._ready()) return;
      if (Math.random() < 0.5) {
        this.rustle();
      } else {
        this.thump(0.5);
      }
    }

    /** Predatory ek-ek-ek cat chattering (great for Hesitation / Cursor Slap) */
    chatter() {
      if (!this._ready()) return;
      const t = this._t();
      for (let i = 0; i < 4; i++) {
        const at = i * 0.072 + (i > 1 ? 0.018 : 0);
        this._tone(t + at, { f: 1050 + i * 45, f2: 1520 + i * 40, dur: 0.034, gain: 0.065, type: 'triangle', bus: 'cat', pan: PAN_CAT });
        this._noise(t + at, { dur: 0.02, f: 3300, q: 2, gain: 0.045, bus: 'cat', pan: PAN_CAT });
      }
    }

    // ---- 3-FORMANT GLOTTAL CAT VOICE SYNTHESIZER ---------------------------------------

    _voice(t, o) {
      const c = this.ctx;
      t = this._t(t);
      const dur = o.dur;
      const f0 = o.f0;

      const osc = c.createOscillator();
      osc.type = o.wave || 'sawtooth';
      osc.frequency.setValueAtTime(f0 * o.contour[0][1], t);
      for (let i = 1; i < o.contour.length; i++) {
        osc.frequency.linearRampToValueAtTime(f0 * o.contour[i][1], t + o.contour[i][0] * dur);
      }

      // Pitch vibrato
      const lfo = c.createOscillator();
      lfo.frequency.value = o.vib || 5.5;
      const lg = c.createGain();
      lg.gain.value = f0 * (o.vibDepth != null ? o.vibDepth : 0.018);
      lfo.connect(lg);
      lg.connect(osc.frequency);

      // Optional throaty growl AM
      const am = c.createGain();
      am.gain.value = 1;
      let growlOsc = null;
      if (o.growl) {
        const depth = o.growlDepth != null ? o.growlDepth : 0.6;
        growlOsc = c.createOscillator();
        growlOsc.frequency.value = o.growl;
        const gg = c.createGain();
        gg.gain.value = depth / 2;
        am.gain.value = 1 - depth / 2;
        growlOsc.connect(gg);
        gg.connect(am.gain);
      }
      osc.connect(am);

      // 3 moving parallel vocal-tract formants + breath noise
      const mix = c.createGain();
      mix.gain.value = 1;
      const Qs = [9, 11, 13];
      const Gs = [1.0, 0.62, 0.30];
      const noise = this._noiseSrc('white');
      const ng = c.createGain();
      ng.gain.value = o.breath != null ? o.breath : 0.12;
      noise.connect(ng);

      for (let i = 0; i < 3; i++) {
        const f = c.createBiquadFilter();
        f.type = 'bandpass';
        f.Q.value = (o.q || 1) * Qs[i];
        f.frequency.setValueAtTime(o.formants[0][i + 1], t);
        for (let k = 1; k < o.formants.length; k++) {
          f.frequency.linearRampToValueAtTime(o.formants[k][i + 1], t + o.formants[k][0] * dur);
        }
        const fg = c.createGain();
        fg.gain.value = Gs[i];
        am.connect(f);
        ng.connect(f);
        f.connect(fg);
        fg.connect(mix);
      }

      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = o.lp || 6500;

      const amp = c.createGain();
      const shape = o.shape || [[0, 0], [0.12, 1], [0.65, 0.75], [1, 0]];
      amp.gain.setValueAtTime(EPS, t);
      for (const [u, v] of shape) {
        amp.gain.linearRampToValueAtTime(Math.max(EPS, v * (o.gain || 0.3) * 2.6), t + Math.max(0.004, u * dur));
      }

      mix.connect(lp);
      lp.connect(amp);
      amp.connect(this._out(o.bus || 'cat', o.pan != null ? o.pan : PAN_CAT, 0));

      const end = t + dur + 0.08;
      osc.start(t);
      lfo.start(t);
      noise.start(t, Math.random());
      if (growlOsc) growlOsc.start(t);
      osc.stop(end);
      lfo.stop(end);
      noise.stop(end);
      if (growlOsc) growlOsc.stop(end);
    }

    /** Polite rising chirp ("prrp!") */
    playChirp(at, lvl = 0) {
      if (!this._ready()) return;
      this._voice(at, {
        dur: 0.14,
        f0: 560 - lvl * 80,
        contour: [[0, 0.78], [0.35, 1.5], [1, 1.25]],
        formants: [[0, 480, 1700, 3000], [1, 800, 2500, 3300]],
        vib: 27,
        vibDepth: 0.06,
        gain: 0.30,
        breath: 0.05,
        shape: [[0, 0], [0.1, 1], [0.6, 0.9], [1, 0]]
      });
    }

    /** Quizzical / mildly annoyed trilled "mrrp?" */
    playMrrp(at, lvl = 0.4) {
      if (!this._ready()) return;
      this._voice(at, {
        dur: 0.2 + 0.14 * lvl,
        f0: 340 - lvl * 70,
        contour: [[0, 0.85], [0.45, 1.3], [1, 1.0 - lvl * 0.25]],
        formants: [[0, 420, 1300, 2700], [0.5, 700, 1700, 2900], [1, 600, 1300, 2700]],
        growl: 31,
        growlDepth: 0.55 + lvl * 0.35,
        vib: 6,
        gain: 0.32,
        breath: 0.1
      });
    }

    /** Rising question-mark "mrrp??" when the user turns it off themselves */
    playHuh(at) {
      if (!this._ready()) return;
      this._voice(at, {
        dur: 0.42,
        f0: 360,
        contour: [[0, 0.85], [0.55, 0.82], [1, 1.45]],
        formants: [[0, 400, 1200, 2700], [0.4, 700, 1800, 2900], [1, 780, 2300, 3200]],
        growl: 26,
        growlDepth: 0.4,
        gain: 0.32,
        breath: 0.08
      });
    }

    /** Expressive multi-formant judgmental meow */
    playMeow(at, lvl = 0.5) {
      if (!this._ready()) return;
      const dur = 0.52 + lvl * 0.48;
      this._voice(at, {
        dur,
        f0: 430 - lvl * 90,
        contour: [[0, 0.8], [0.16, 1.38], [0.42, 1.22], [0.8, 0.86], [1, 0.62]],
        formants: [
          [0, 360, 1100, 2600],
          [0.16, 760, 2150, 3000],
          [0.5, 760, 1800, 2850],
          [1, 430, 880, 2400]
        ],
        vib: 5.2,
        vibDepth: 0.02 + lvl * 0.01,
        gain: 0.34,
        breath: 0.1 + lvl * 0.05,
        shape: [[0, 0], [0.1, 0.9], [0.3, 1], [0.7, 0.8], [1, 0]]
      });
    }

    /** Low irritated throaty grumble */
    playGrumble(at, lvl = 0.5) {
      if (!this._ready()) return;
      const dur = 0.55 + lvl * 0.6;
      this._voice(at, {
        dur,
        f0: 74,
        contour: [[0, 1.1], [0.5, 0.92], [1, 0.72]],
        formants: [[0, 280, 720, 1500], [1, 210, 600, 1400]],
        growl: 17 + lvl * 4,
        growlDepth: 0.85,
        vib: 7,
        vibDepth: 0.04,
        lp: 1200,
        gain: 0.46,
        breath: 0.2,
        q: 0.7,
        shape: [[0, 0], [0.2, 1], [0.7, 0.9], [1, 0]]
      });
    }

    /** Sharp disdainful nasal huff ("pfft!") */
    playHuff(at, lvl = 0.5) {
      if (!this._ready()) return;
      const t = this._t(at);
      this._noise(t, { dur: 0.13, f: 2500, f2: 1050, q: 0.85, gain: 0.30 + 0.09 * lvl, attack: 0.008, bus: 'cat', pan: PAN_CAT });
      this._noise(t, { dur: 0.10, type: 'pink', ft: 'lowpass', f: 700, q: 0.7, gain: 0.26, attack: 0.01, bus: 'cat', pan: PAN_CAT });
      this._voice(t + 0.01, {
        dur: 0.09,
        f0: 260,
        contour: [[0, 1.05], [1, 0.8]],
        formants: [[0, 700, 1300, 2600], [1, 500, 1000, 2400]],
        gain: 0.15,
        breath: 0.4,
        shape: [[0, 0], [0.2, 1], [1, 0]]
      });
    }

    /** Exasperated pink-noise sigh + descending low "mreh..." */
    playExasperatedSigh(at, lvl = 0.65) {
      if (!this._ready()) return;
      const c = this.ctx;
      const t = this._t(at);
      const dur = 0.95 + lvl * 0.45;

      const src = this._noiseSrc('pink');
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 1.3;
      f.frequency.setValueAtTime(1100, t);
      f.frequency.exponentialRampToValueAtTime(380, t + dur);

      const g = c.createGain();
      g.gain.setValueAtTime(EPS, t);
      g.gain.exponentialRampToValueAtTime(0.42, t + 0.20);
      g.gain.exponentialRampToValueAtTime(0.24, t + dur * 0.55);
      g.gain.exponentialRampToValueAtTime(EPS, t + dur);

      src.connect(f);
      f.connect(g);
      g.connect(this._out('cat', PAN_CAT, 0));
      src.start(t, Math.random());
      src.stop(t + dur + 0.1);

      this._voice(t + 0.05, {
        dur: dur * 0.85,
        f0: 190,
        contour: [[0, 1.15], [0.35, 1.0], [1, 0.62]],
        formants: [[0, 700, 1200, 2600], [1, 430, 900, 2400]],
        vib: 4.6,
        gain: 0.18,
        breath: 0.5,
        shape: [[0, 0], [0.25, 1], [0.6, 0.6], [1, 0]],
        lp: 3200
      });
    }

    /** High-frequency angry hiss at peak irritation */
    playHiss(at) {
      if (!this._ready()) return;
      const t = this._t(at);
      this._noise(t, { dur: 0.5, ft: 'highpass', f: 3200, f2: 5200, q: 0.8, gain: 0.25, attack: 0.03, peakAt: 0.12, bus: 'cat', pan: PAN_CAT });
      this._noise(t + 0.03, { dur: 0.42, f: 6800, q: 1.2, gain: 0.10, attack: 0.05, bus: 'cat', pan: PAN_CAT });
    }

    /** Drifting 24.5Hz sawtooth + pulsed brown-noise purr with breathing envelope */
    playPurr(duration = 2.4, amp = 0.72) {
      if (!this._ready()) return;
      this.stopPurr(0.05);
      const c = this.ctx;
      const t = this._t();

      const saw = c.createOscillator();
      saw.type = 'sawtooth';
      saw.frequency.value = 24.5;
      const drift = c.createOscillator();
      drift.frequency.value = 0.37;
      const dg = c.createGain();
      dg.gain.value = 1.4;
      drift.connect(dg);
      dg.connect(saw.frequency);

      const hp = c.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 55;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 150;
      bp.Q.value = 0.9;
      const sg = c.createGain();
      sg.gain.value = 0.55;
      saw.connect(hp);
      hp.connect(bp);
      bp.connect(sg);

      // Pulsed brown-noise texture
      const n = this._noiseSrc('brown');
      const nf = c.createBiquadFilter();
      nf.type = 'lowpass';
      nf.frequency.value = 420;
      const pulse = c.createOscillator();
      pulse.frequency.value = 24.5;
      const pg = c.createGain();
      pg.gain.value = 0.5;
      const ng = c.createGain();
      ng.gain.value = 0.5;
      pulse.connect(pg);
      pg.connect(ng.gain);
      n.connect(nf);
      nf.connect(ng);

      // Slow breathing amplitude modulation
      const breath = c.createOscillator();
      breath.frequency.value = 0.42;
      const bg = c.createGain();
      bg.gain.value = 0.25;
      breath.connect(bg);

      const env = c.createGain();
      env.gain.setValueAtTime(EPS, t);
      env.gain.linearRampToValueAtTime(0.15 * amp, t + Math.min(0.7, duration * 0.3));
      env.gain.setValueAtTime(0.15 * amp, t + Math.max(duration - 0.7, duration * 0.5));
      env.gain.linearRampToValueAtTime(EPS, t + duration);
      bg.connect(env.gain);

      sg.connect(env);
      ng.connect(env);
      env.connect(this._out('cat', PAN_CAT, 0));

      [saw, drift, n, pulse, breath].forEach((node) => {
        node.start(t);
        node.stop(t + duration + 0.1);
      });
      this._purr = { env, until: t + duration };
    }

    stopPurr(fade = 0.05) {
      if (!this.ctx || !this._purr) return;
      const t = this.ctx.currentTime;
      try {
        this._purr.env.gain.cancelScheduledValues(t);
        this._purr.env.gain.setTargetAtTime(0, t, fade);
      } catch (_) { /* noop */ }
      this._purr = null;
    }

    /** Cursor Slap: crisp paw THWAP + cartoon flight pitch-drop + indignant mrow */
    playSlap() {
      if (!this._ready()) return;
      const t = this._t();
      this._tone(t, { f: 270, f2: 58, dur: 0.14, gain: 0.45, type: 'triangle', send: 0.18 });
      this._noise(t, { dur: 0.045, f: 2200, q: 0.85, gain: 0.38, send: 0.2 });
      this._noise(t, { dur: 0.095, ft: 'lowpass', f: 1150, q: 0.7, gain: 0.30 });
      // Subtle cursor knock-away pitch glide
      this._tone(t + 0.02, { f: 1080, f2: 260, dur: 0.42, gain: 0.065, type: 'triangle', pan: 0.22 });
      this.playMrrp(t + 0.03, 0.85);
    }

    /** Mid-action vocal scaled to current irritation [0..1] */
    playVocalForMood(irritation) {
      if (!this._ready()) return;
      if (irritation < 0.2) {
        if (Math.random() < 0.65) this.playChirp(null, 0);
      } else if (irritation < 0.42) {
        this.playMrrp(null, irritation);
      } else if (irritation < 0.65) {
        Math.random() < 0.55 ? this.playGrumble(null, irritation) : this.playMrrp(null, irritation);
      } else if (irritation < 0.84) {
        Math.random() < 0.55 ? this.playHuff(null, irritation) : this.playMeow(null, irritation);
      } else {
        Math.random() < 0.5 ? this.playExasperatedSigh(null, irritation) : this.playHiss();
      }
    }

    /** 7-tier escalating post-defeat commentary bank (level 0..6) */
    playReaction(level) {
      if (!this._ready()) return;
      const t = this.ctx.currentTime + 0.18;
      const L = clamp(level | 0, 0, 6);
      const bank = {
        0: [() => this.playChirp(t, 0)],
        1: [
          () => { this.playChirp(t, 0.3); this.playMrrp(t + 0.24, 0.15); },
          () => this.playChirp(t, 0.2)
        ],
        2: [
          () => { this.playMrrp(t, 0.5); this.playGrumble(t + 0.3, 0.25); },
          () => { this.playMrrp(t, 0.4); this.playMrrp(t + 0.3, 0.55); }
        ],
        3: [
          () => { this.playHuff(t, 0.4); this.playMrrp(t + 0.26, 0.65); },
          () => { this.playGrumble(t, 0.45); this.playHuff(t + 0.55, 0.5); }
        ],
        4: [
          () => { this.playGrumble(t, 0.6); this.playHuff(t + 0.5, 0.7); this.playMrrp(t + 0.78, 0.85); },
          () => { this.playHuff(t, 0.7); this.playMeow(t + 0.25, 0.35); }
        ],
        5: [
          () => { this.playExasperatedSigh(t, 0.7); this.playMeow(t + 0.95, 0.6); },
          () => { this.playHuff(t, 0.8); this.playExasperatedSigh(t + 0.28, 0.8); }
        ],
        6: [
          () => {
            this.playHiss(t);
            this.thump(0.8);
            setTimeout(() => this.thump(1.0), 230);
            this.playExasperatedSigh(t + 0.75, 1.0);
            this.playMeow(t + 1.85, 1.0);
          },
          () => {
            this.playHuff(t, 1.0);
            this.playGrumble(t + 0.2, 1.0);
            this.playHiss(t + 1.05);
            this.playMeow(t + 1.45, 0.9);
          }
        ]
      };
      pick(bank[L])();
    }
  }

  global.CatAudio = CatAudio;
})(window);
