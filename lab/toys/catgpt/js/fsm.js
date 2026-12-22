/**
 * CATGPT Mk.II — Finite State Machine & Escalating Personality Engine
 * Features:
 *   - 6 behavioral variants (STANDARD, LAZY_PUSH, HESITATION, DOUBLE_TAP, FAKE_OUT, CURSOR_SLAP)
 *   - Level-triggered preemption guard -> ROBBED state (SABOTAGED?, playHuh, *mrrp?*, fast retract)
 *   - Level-triggered REFLEX guard in ROBBED / RETRACTING / CLOSING for spam-click resilience
 *   - Lever lock during physical paw contact with audio.denied() resistance
 *   - Synchronized CatAudio + CatFX mirth feedback anchored to the left-side hatch
 */
(function (global) {
  'use strict';

  const STATES = {
    IDLE: 'IDLE',
    TRIGGERED: 'TRIGGERED',
    PEEKING: 'PEEKING',
    FAKE_OUT_CLOSE: 'FAKE_OUT_CLOSE',
    FAKE_OUT_WAIT: 'FAKE_OUT_WAIT',
    EXTENDING: 'EXTENDING',
    HOVERING: 'HOVERING',
    SLAPPING_CURSOR: 'SLAPPING_CURSOR',
    SLAP_HOLD: 'SLAP_HOLD',
    STRIKING: 'STRIKING',
    DOUBLE_TAP_BACK: 'DOUBLE_TAP_BACK',
    DOUBLE_TAP_HIT: 'DOUBLE_TAP_HIT',
    ROBBED: 'ROBBED',
    REFLEX: 'REFLEX',
    RETRACTING: 'RETRACTING',
    CLOSING: 'CLOSING'
  };

  const VARIANTS = {
    STANDARD: 'STANDARD',
    LAZY_PUSH: 'LAZY_PUSH',
    HESITATION: 'HESITATION',
    DOUBLE_TAP: 'DOUBLE_TAP',
    FAKE_OUT: 'FAKE_OUT',
    CURSOR_SLAP: 'CURSOR_SLAP'
  };

  // Active cat states where user flipping OFF triggers ROBBED preemption
  const PREEMPTABLE_STATES = new Set([
    STATES.TRIGGERED,
    STATES.PEEKING,
    STATES.FAKE_OUT_CLOSE,
    STATES.FAKE_OUT_WAIT,
    STATES.EXTENDING,
    STATES.HOVERING,
    STATES.SLAPPING_CURSOR,
    STATES.SLAP_HOLD
  ]);

  // Retreat states where user flipping ON triggers instant REFLEX re-swat
  const REFLEX_STATES = new Set([
    STATES.ROBBED,
    STATES.RETRACTING,
    STATES.CLOSING
  ]);

  const NOOP_FX = {
    shake() {},
    kick() {},
    caption() {},
    defeat() {},
    puff() {},
    impact() {},
    anger() {},
    cursor: { capture() {}, shoo() {}, release() {}, isCaptured() { return false; } }
  };

  class CatMachineFSM {
    constructor(physics, audio, fx, onEvent) {
      // Support legacy 3-arg signature (physics, audio, onEvent) cleanly
      if (typeof fx === 'function') {
        onEvent = fx;
        fx = null;
      }

      this.physics = physics;
      this.audio = audio;
      this.fx = fx || NOOP_FX;
      this.onEvent = onEvent || function () {};

      this.state = STATES.IDLE;
      this.stateTime = 0;
      this.phaseDuration = 0;
      this.clock = 0;

      this.switchOn = false;
      this.leverLocked = false;
      this.defeats = 0;
      this.irritation = 0; // 0.0 (chill) -> 1.0 (pure contempt)
      this.lastFlipTimestamp = 0;
      this.rapidCombo = 0;

      this.variant = VARIANTS.STANDARD;
      this.lastSpecialVariant = null;
      this.slapCompleted = false;
      this.fastReflex = false;

      // Temporary status override (e.g., "SABOTAGED?" for 2.6s on ROBBED)
      this.statusOverride = null;
      this.statusOverrideUntil = 0;

      // Scheduled simulation timers (cancelled/guarded cleanly by clock)
      this._timers = [];

      // Live pointer tracking in normalized paw space relative to box
      this.pointerActive = false;
      this.pointerType = 'mouse';
      this.pointerNormX = 1.0;
      this.pointerNormY = 0.0;
      this.pointerScreenX = 0;
      this.pointerScreenY = 0;

      // Retained for subtle paw-print smudge overlay in renderer
      this.fxEvents = [];

      // Idle life timers
      this.idleLifeTimer = 4.2 + Math.random() * 4.0;
      this.purring = false;
      this.purrRemaining = 0;

      // Eyes visibility & glare
      this.eyesVisible = false;
    }

    _later(delaySec, fn) {
      this._timers.push({ at: this.clock + delaySec, fn });
    }

    flashStatus(text, durationSec) {
      this.statusOverride = text;
      this.statusOverrideUntil = this.clock + (durationSec || 2.6);
    }

    getStatusLabel() {
      if (this.statusOverride && this.clock < this.statusOverrideUntil) {
        return this.statusOverride;
      }
      if (this.defeats === 0 && !this.switchOn) return 'IDLE';
      if (this.defeats <= 2) return 'UNIMPRESSED';
      if (this.defeats <= 5) return 'MILDLY ANNOYED';
      if (this.defeats <= 9) return 'JUDGING YOU';
      if (this.defeats <= 14) return 'DEEPLY OFFENDED';
      if (this.defeats <= 21) return 'HOSTILE';
      return 'PURE CONTEMPT';
    }

    getReactionLevel() {
      const tier = Math.min(6, Math.floor(this.defeats / 3));
      const heatBonus = Math.round(this.irritation * 1.4);
      return Math.max(0, Math.min(6, tier + (this.defeats > 1 ? Math.min(2, heatBonus) : 0)));
    }

    setPointer(active, normX, normY, screenX, screenY, pointerType) {
      this.pointerActive = active;
      if (pointerType) this.pointerType = pointerType;
      this.pointerNormX = normX;
      this.pointerNormY = normY;
      this.pointerScreenX = screenX;
      this.pointerScreenY = screenY;
    }

    /** Called when user flips the switch */
    userToggleSwitch() {
      if (this.leverLocked) {
        // Cat currently holds the lever: tactile resistance!
        if (this.audio.denied) this.audio.denied();
        this.physics.switchAngle.impulse(this.switchOn ? 3.2 : -3.2);
        this.fx.kick(0.8, 0);
        return;
      }

      const now = performance.now();

      if (!this.switchOn) {
        // User flips switch ON
        this.switchOn = true;
        this.purring = false;
        this.purrRemaining = 0;
        this.audio.stopPurr(0.04);

        // Track rapid spam-clicking
        const sinceLast = (now - this.lastFlipTimestamp) / 1000;
        this.lastFlipTimestamp = now;
        if (sinceLast < 2.2) {
          this.rapidCombo = Math.min(8, this.rapidCombo + 1);
        } else {
          this.rapidCombo = Math.max(0, this.rapidCombo - 1);
        }

        // Escalate irritation
        const spamBoost = this.rapidCombo * 0.045;
        this.irritation = Math.min(1.0, this.irritation + 0.095 + spamBoost);

        // Tactile switch snap
        this.physics.switchAngle.set(1, 560, 24);
        this.physics.switchAngle.impulse(8.5);
        this.physics.kickBox(1.8, 1.2, 0.004);
        this.fx.kick(1.2, 0.6);
        this.audio.playSwitchFlip(true, 1.0);
        this.onEvent('switch_on', { defeats: this.defeats });

        // Immediate transition (level-triggered guards in update() back this up too)
        if (this.state === STATES.IDLE) {
          this.fastReflex = false;
          this.variant = this._pickVariant();
          this.slapCompleted = false;
          this._enter(STATES.TRIGGERED);
        } else if (REFLEX_STATES.has(this.state)) {
          this._enter(STATES.REFLEX);
        }
      } else {
        // User voluntarily flips switch OFF themselves before the paw reaches it!
        this.switchOn = false;
        this.physics.switchAngle.set(-1, 540, 24);
        this.physics.switchAngle.impulse(-8.0);
        this.fx.kick(-1.0, 0.5);
        this.audio.playSwitchFlip(false, 0.85);
        this.onEvent('switch_user_off', { defeats: this.defeats });

        if (PREEMPTABLE_STATES.has(this.state)) {
          this._enter(STATES.ROBBED);
        }
      }
    }

    /** User raps/knocks on the wooden-and-aluminum cabinet outside the switch */
    userKnockCabinet() {
      this.audio.knock();
      this.fx.kick(0, 1.5);
      this.physics.kickBox((Math.random() - 0.5) * 2.2, 2.0, (Math.random() - 0.5) * 0.007);

      if (this.state === STATES.IDLE) {
        this.purring = false;
        this.purrRemaining = 0;
        this.audio.stopPurr(0.05);
        this.irritation = Math.min(1.0, this.irritation + 0.04);

        this._later(0.28, () => {
          if (this.state !== STATES.IDLE) return;
          this.audio.playMrrp(null, 0.3 + 0.4 * this.irritation);
          this.fx.caption(this.irritation > 0.5 ? '*hmph*' : '*mrrp?*');
          if (this.irritation > 0.65) {
            this.audio.thump(0.65);
            this.fx.shake(0.2);
          }
        });
      }
    }

    _pickVariant() {
      if (this.defeats === 0) return VARIANTS.STANDARD;

      const d = this.defeats;
      const irr = this.irritation;

      const canCursorSlap =
        d >= 3 &&
        this.pointerActive &&
        this.pointerType !== 'touch' &&
        Math.hypot(this.pointerNormX, this.pointerNormY) < 2.6;

      const weights = [
        { v: VARIANTS.STANDARD, w: Math.max(18, 52 - d * 2.2) },
        { v: VARIANTS.LAZY_PUSH, w: d >= 1 ? 18 + (1 - irr) * 10 : 0 },
        { v: VARIANTS.HESITATION, w: d >= 2 ? 18 + irr * 14 : 0 },
        { v: VARIANTS.DOUBLE_TAP, w: d >= 2 ? 15 + irr * 18 : 0 },
        { v: VARIANTS.FAKE_OUT, w: d >= 3 ? 13 + irr * 12 : 0 },
        { v: VARIANTS.CURSOR_SLAP, w: canCursorSlap ? 10 + irr * 14 : 0 }
      ];

      for (const item of weights) {
        if (item.v !== VARIANTS.STANDARD && item.v === this.lastSpecialVariant) {
          item.w *= 0.15;
        }
      }

      const total = weights.reduce((acc, item) => acc + item.w, 0);
      let r = Math.random() * total;
      let chosen = VARIANTS.STANDARD;
      for (const item of weights) {
        r -= item.w;
        if (r <= 0) {
          chosen = item.v;
          break;
        }
      }

      if (chosen !== VARIANTS.STANDARD) {
        this.lastSpecialVariant = chosen;
      }
      return chosen;
    }

    _enter(nextState) {
      this.state = nextState;
      this.stateTime = 0;

      const irr = this.irritation;
      const v = this.variant;

      switch (nextState) {
        case STATES.IDLE:
          this.leverLocked = false;
          this.fastReflex = false;
          this.eyesVisible = false;
          this.fx.cursor.release();
          this.physics.eyeOpen.set(0, 140, 18);
          this.physics.hatch.set(0, 220, 20);
          this.physics.pawExtend.set(0, 200, 22);
          this.physics.pawX.set(0, 200, 22);
          this.physics.pawY.set(0, 200, 22);
          this.physics.pawPress.set(0, 240, 22);
          this.physics.pawSpread.set(0, 180, 18);
          this.idleLifeTimer = 4.0 + Math.random() * 5.0;
          break;

        case STATES.TRIGGERED: {
          this.leverLocked = false;
          let beat = 0.34 - irr * 0.16;
          if (v === VARIANTS.LAZY_PUSH) beat = 0.62;
          if (v === VARIANTS.HESITATION) beat = 0.42;
          if (v === VARIANTS.FAKE_OUT) beat = 0.38;
          this.phaseDuration = Math.max(0.11, beat + (Math.random() - 0.5) * 0.06);
          break;
        }

        case STATES.PEEKING: {
          this.leverLocked = false;
          this.eyesVisible = true;
          this.physics.eyeOpen.set(1, 180, 16);

          if (v === VARIANTS.CURSOR_SLAP) {
            this.fx.cursor.capture();
          }

          const openTarget =
            v === VARIANTS.LAZY_PUSH ? 0.52 :
            v === VARIANTS.HESITATION ? 0.64 :
            v === VARIANTS.FAKE_OUT ? 0.55 :
            0.96;
          const speed = v === VARIANTS.LAZY_PUSH ? 0.55 : 1.0 + irr * 0.65;
          const stiff = v === VARIANTS.LAZY_PUSH ? 95 : 220 + irr * 140;
          this.physics.hatch.set(openTarget, stiff, v === VARIANTS.LAZY_PUSH ? 18 : 19);
          this.audio.playHatchOpen(speed);

          if (v === VARIANTS.LAZY_PUSH) {
            this.phaseDuration = 0.48;
          } else if (v === VARIANTS.HESITATION) {
            this.phaseDuration = 0.38;
            this.audio.playVocalForMood(irr);
          } else if (v === VARIANTS.FAKE_OUT) {
            this.phaseDuration = 0.42;
            if (Math.random() < 0.65) this.audio.playMrrp(null, irr);
          } else if (v === VARIANTS.CURSOR_SLAP) {
            this.phaseDuration = 0.34;
            this.audio.playGrumble(null, 0.4);
          } else {
            this.phaseDuration = Math.max(0.13, 0.24 - irr * 0.09);
            if (Math.random() < 0.42 + irr * 0.25) {
              this.audio.playVocalForMood(irr);
            }
          }
          break;
        }

        case STATES.FAKE_OUT_CLOSE:
          this.eyesVisible = false;
          this.physics.eyeOpen.set(0, 220, 18);
          this.physics.hatch.set(0, 320, 20);
          this.audio.playHatchClose(0.42);
          this.physics.kickBox(0, 1.8, -0.004);
          this.fx.kick(0, 1.1);
          this.phaseDuration = 0.16;
          break;

        case STATES.FAKE_OUT_WAIT:
          this.phaseDuration = 1.05 + Math.random() * 0.25;
          this._later(0.35, () => {
            if (this.state === STATES.FAKE_OUT_WAIT) this.audio.chatter();
          });
          break;

        case STATES.REFLEX:
          // Impatient fast re-swat when user spam-clicks ON during ROBBED / RETRACTING / CLOSING
          this.leverLocked = false;
          this.fastReflex = true;
          this.irritation = Math.min(1.0, this.irritation + 0.14);
          this.variant = this.irritation > 0.58 && Math.random() < 0.32
            ? VARIANTS.DOUBLE_TAP
            : VARIANTS.STANDARD;
          this.slapCompleted = false;
          this.audio.playMrrp(null, Math.min(1, this.irritation + 0.2));
          this.physics.hatch.set(1.06, 460, 20);
          this.fx.shake(0.22);
          this._enter(STATES.EXTENDING);
          break;

        case STATES.EXTENDING: {
          this.eyesVisible = true;
          this.physics.eyeOpen.set(1, 200, 16);

          const isLazy = v === VARIANTS.LAZY_PUSH && !this.fastReflex;
          const isAngry = this.fastReflex || irr > 0.6 || v === VARIANTS.FAKE_OUT;
          const hatchTarget = isLazy ? 0.62 : (isAngry ? 1.08 : 0.98);
          this.physics.hatch.set(hatchTarget, isLazy ? 110 : (this.fastReflex ? 460 : 320), isLazy ? 19 : 20);

          const pawStiff = isLazy ? 78 : (this.fastReflex ? 420 : (220 + irr * 180));
          const pawDamp = isLazy ? 18 : 21;

          this.physics.pawExtend.set(1.0, pawStiff, pawDamp);
          this.physics.pawX.set(0.96, pawStiff, pawDamp);
          this.physics.pawY.set(isLazy ? -0.05 : -0.18, pawStiff, pawDamp);
          this.physics.pawSpread.set(isAngry ? 0.78 : 0.2, 180, 18);

          if (!isLazy) {
            this.audio.swish(1, 0.65 + irr * 0.45 + (this.fastReflex ? 0.25 : 0));
          }
          if (isAngry && Math.random() < 0.55) {
            this.audio.claw();
          }

          this.phaseDuration = isLazy
            ? 0.62
            : (this.fastReflex ? 0.13 : Math.max(0.14, 0.27 - irr * 0.1));
          break;
        }

        case STATES.HOVERING:
          this.physics.hatch.set(0.95, 210, 19);
          this.physics.pawX.set(0.95, 160, 18);
          this.physics.pawY.set(-0.24, 160, 18);
          this.physics.pawSpread.set(0.7, 180, 16);
          this.audio.claw();
          if (Math.random() < 0.55) this.audio.chatter();
          this.phaseDuration = 0.62 + Math.random() * 0.22;
          break;

        case STATES.SLAPPING_CURSOR: {
          this.eyesVisible = true;
          this.fx.cursor.capture();
          this.physics.hatch.set(1.12, 420, 20);
          this.physics.pawExtend.set(1.25, 420, 22);
          this.physics.pawSpread.set(1.0, 320, 18);
          this.audio.swish(1, 1.2);
          this.audio.claw();
          this.fx.shake(0.25);
          this.phaseDuration = 0.20;
          break;
        }

        case STATES.SLAP_HOLD: {
          this.slapCompleted = true;
          this.audio.playSlap();

          // Compute slap launch vector from left-side hatch toward cursor
          const dirX = this.pointerNormX >= 0 ? 1 : -1;
          const mag = Math.hypot(this.pointerNormX, this.pointerNormY) || 1;
          const nx = this.pointerNormX / mag || dirX;
          const ny = this.pointerNormY / mag;

          // Launch flying fake OS arrow cursor!
          this.fx.cursor.shoo(nx * 1950 + dirX * 350, ny * 1200 - 520);
          this.fx.impact(this.pointerScreenX, this.pointerScreenY);
          this.fx.shake(1.35);
          this.fx.kick(nx * 5, 2.0);
          this.fx.puff(4);
          this.fx.caption('*bap*');

          this.physics.kickBox(7.0, -5.0, 0.022);

          // Subtle paw-print smudge decal at slap point
          this.fxEvents.push({
            type: 'slap',
            x: this.pointerScreenX,
            y: this.pointerScreenY,
            age: 0,
            duration: 1.5,
            angle: (Math.random() - 0.5) * 0.5
          });

          this.onEvent('cursor_slap', {
            x: this.pointerScreenX,
            y: this.pointerScreenY
          });
          this.phaseDuration = 0.28;
          break;
        }

        case STATES.STRIKING: {
          this.leverLocked = true;
          const isLazy = v === VARIANTS.LAZY_PUSH && !this.fastReflex;
          const isSlam = this.fastReflex || v === VARIANTS.HESITATION || v === VARIANTS.FAKE_OUT || irr > 0.65;
          const power = isSlam ? 1.45 : (isLazy ? 0.45 : 1.0);

          this.physics.pawX.set(0.76, isLazy ? 130 : 480, isLazy ? 19 : 22);
          this.physics.pawY.set(0.06, isLazy ? 130 : 480, isLazy ? 19 : 22);
          this.physics.pawPress.set(1.0, isLazy ? 160 : 520, 22);

          if (this.switchOn) {
            this.switchOn = false;
            this.defeats += 1;
            this.physics.odometerTarget = this.defeats;

            const intensity = isSlam ? 1.35 : (isLazy ? 0.68 : 1.0);
            this.physics.switchAngle.set(-1, isSlam ? 720 : 540, 22);
            this.physics.switchAngle.impulse(isSlam ? -14.5 : -9.5);
            this.audio.hit(isSlam ? 1.1 : (isLazy ? 0.45 : 0.75));
            this.audio.playSwitchFlip(false, intensity);

            const carryTicks = this.defeats % 100 === 0 ? 3 : (this.defeats % 10 === 0 ? 2 : 1);
            this._later(0.055, () => this.audio.playOdometerClick(carryTicks));

            const lvl = this.getReactionLevel();
            this.audio.playReaction(lvl);
            this.fx.defeat({ power, level: lvl, mood: irr });

            if (isSlam) {
              this.physics.kickBox(-6.0, 4.2, -0.022);
            } else {
              this.physics.kickBox(-2.2, 1.6, -0.007);
            }

            this.onEvent('defeat', {
              defeats: this.defeats,
              status: this.getStatusLabel(),
              variant: this.variant,
              level: lvl
            });
          }

          this.phaseDuration = isLazy ? 0.28 : (isSlam ? 0.16 : 0.18);
          break;
        }

        case STATES.DOUBLE_TAP_BACK:
          this.leverLocked = false;
          this.physics.pawX.set(0.92, 260, 20);
          this.physics.pawY.set(-0.22, 260, 20);
          this.physics.pawPress.set(0, 280, 20);
          this.phaseDuration = 0.24;
          break;

        case STATES.DOUBLE_TAP_HIT:
          this.leverLocked = true;
          this.physics.pawX.set(0.72, 520, 22);
          this.physics.pawY.set(0.05, 520, 22);
          this.physics.pawPress.set(0.95, 520, 22);
          this.physics.switchAngle.impulse(-5.5);
          this.physics.kickBox(-3.2, 2.4, -0.011);
          this.fx.shake(0.45);
          this.fx.kick(-2.8, 1.2);
          this.fx.puff(2);
          this.audio.hit(0.65);
          this.audio.playSwitchFlip(false, 0.62);
          if (Math.random() < 0.6) this.audio.playHuff(null, irr);
          this.phaseDuration = 0.17;
          break;

        case STATES.ROBBED:
          // User flipped the switch OFF before the cat reached it!
          this.leverLocked = false;
          this.fastReflex = false;
          this.fx.cursor.release();
          this.irritation = Math.min(1.0, this.irritation + 0.08);
          this.audio.playHuh();
          this.fx.caption('*mrrp?*');
          this.flashStatus('SABOTAGED?', 2.6);

          // Peek bewildered eyes briefly while briskly retracting paw with claws sheathed
          this.eyesVisible = true;
          this.physics.eyeOpen.set(1, 200, 16);
          if (this.physics.hatch.target < 0.45) {
            this.physics.hatch.set(0.52, 220, 18);
            this.audio.playHatchOpen(0.9);
          }
          this.physics.pawSpread.set(0, 260, 20); // claw = 0
          this.physics.pawPress.set(0, 320, 22);
          this.physics.pawExtend.set(0, 340, 22);
          this.physics.pawX.set(0, 340, 22);
          this.physics.pawY.set(0, 340, 22);

          this.onEvent('robbed', { defeats: this.defeats, status: 'SABOTAGED?' });
          this.phaseDuration = 1.4; // safety fallback timeout
          break;

        case STATES.RETRACTING: {
          this.leverLocked = false;
          this.fx.cursor.release();
          const isLazy = v === VARIANTS.LAZY_PUSH && !this.fastReflex;
          const stiff = isLazy ? 105 : (210 + irr * 130);
          this.physics.pawExtend.set(0, stiff, 21);
          this.physics.pawX.set(0, stiff, 21);
          this.physics.pawY.set(0, stiff, 21);
          this.physics.pawPress.set(0, 260, 22);
          this.physics.pawSpread.set(0, 180, 18);
          if (!isLazy) this.audio.swish(-1, 0.55 + irr * 0.35);
          this.phaseDuration = isLazy ? 0.44 : Math.max(0.16, 0.28 - irr * 0.08);
          break;
        }

        case STATES.CLOSING: {
          this.leverLocked = false;
          const isAngry = this.fastReflex || irr > 0.58 || v === VARIANTS.FAKE_OUT || v === VARIANTS.HESITATION;
          const slamStiff = isAngry ? 420 : 185;
          this.eyesVisible = false;
          this.physics.eyeOpen.set(0, 240, 18);
          this.physics.hatch.set(0, slamStiff, isAngry ? 16 : 19);

          const slamIntensity = isAngry ? (0.82 + irr * 0.45) : 0.4;
          const closeToken = this.clock;
          this._later(isAngry ? 0.085 : 0.13, () => {
            if (this.state === STATES.CLOSING || this.state === STATES.IDLE) {
              this.audio.playHatchClose(slamIntensity);
              if (isAngry) {
                this.fx.shake(0.42 + irr * 0.25);
                this.fx.kick(0, 2.6);
                this.physics.kickBox(0, 4.4, (Math.random() - 0.5) * 0.014);
              } else {
                this.fx.kick(0, 1.0);
                this.physics.kickBox(0, 1.4, 0);
              }
            }
            void closeToken;
          });

          this.phaseDuration = isAngry ? 0.24 : 0.34;
          break;
        }
      }
    }

    update(dt) {
      this.clock += dt;
      this.stateTime += dt;

      // Flush scheduled simulation timers
      for (let i = this._timers.length - 1; i >= 0; i--) {
        if (this.clock >= this._timers[i].at) {
          const fn = this._timers[i].fn;
          this._timers.splice(i, 1);
          fn();
        }
      }

      // Update slap smudge decals
      for (let i = this.fxEvents.length - 1; i >= 0; i--) {
        this.fxEvents[i].age += dt;
        if (this.fxEvents[i].age >= this.fxEvents[i].duration) {
          this.fxEvents.splice(i, 1);
        }
      }

      // Level-triggered state guards (never strand the FSM under rapid clicking!)
      if (this.state === STATES.IDLE && this.switchOn) {
        this.fastReflex = false;
        this.variant = this._pickVariant();
        this.slapCompleted = false;
        this._enter(STATES.TRIGGERED);
        return;
      }
      if (PREEMPTABLE_STATES.has(this.state) && !this.switchOn) {
        this._enter(STATES.ROBBED);
        return;
      }
      if (REFLEX_STATES.has(this.state) && this.switchOn) {
        this._enter(STATES.REFLEX);
        return;
      }

      // In ROBBED, wait for paw hidden (+ brief bewildered beat), then close hatch cleanly
      if (this.state === STATES.ROBBED) {
        const pawHidden = this.physics.pawExtend.value < 0.08;
        if (pawHidden && this.stateTime >= 0.42) {
          this._enter(STATES.CLOSING);
          return;
        }
      }

      // Gentle irritation cool-down & idle life while IDLE
      if (this.state === STATES.IDLE) {
        this.irritation = Math.max(0, this.irritation - dt * 0.018);
        if (this.purring) {
          this.purrRemaining -= dt;
          if (this.purrRemaining <= 0) this.purring = false;
        } else {
          this.idleLifeTimer -= dt;
          if (this.idleLifeTimer <= 0) {
            this.idleLifeTimer = 5.0 + Math.random() * 6.5;
            if (this.irritation < 0.45 && Math.random() < 0.62) {
              this.purring = true;
              this.purrRemaining = 2.4;
              this.audio.playPurr(2.4, 0.72);
            } else {
              this.audio.playBoxShift();
              this.fx.kick((Math.random() - 0.5) * 1.4, 0.9);
              this.physics.kickBox(
                (Math.random() - 0.5) * 2.4,
                (Math.random() - 0.5) * 1.4,
                (Math.random() - 0.5) * 0.008
              );
            }
          }
        }
      }

      // Continuous eye tracking toward switch or cursor
      if (this.eyesVisible) {
        if (this.state === STATES.SLAPPING_CURSOR || this.state === STATES.SLAP_HOLD) {
          this.physics.eyeLookX.set(Math.max(-1, Math.min(1, this.pointerNormX * 0.6)));
          this.physics.eyeLookY.set(Math.max(-1, Math.min(1, this.pointerNormY * 0.6)));
        } else if (this.state === STATES.HOVERING && this.pointerActive) {
          this.physics.eyeLookX.set(Math.max(-1, Math.min(1, this.pointerNormX * 0.5)));
          this.physics.eyeLookY.set(Math.max(-1, Math.min(1, this.pointerNormY * 0.5)));
        } else {
          this.physics.eyeLookX.set(0.65);
          this.physics.eyeLookY.set(0.15);
        }
      }

      // Continuous tracking during cursor slap lunge
      if (this.state === STATES.SLAPPING_CURSOR) {
        const clampedX = Math.max(-0.4, Math.min(2.3, this.pointerNormX));
        const clampedY = Math.max(-1.6, Math.min(1.1, this.pointerNormY));
        this.physics.pawX.set(clampedX, 460, 22);
        this.physics.pawY.set(clampedY, 460, 22);
      }

      // Subtle angry tremble while hovering
      if (this.state === STATES.HOVERING) {
        const tremble = Math.sin(this.stateTime * 38) * 0.018 * (0.5 + this.irritation);
        this.physics.pawY.target = -0.24 + tremble;
      }

      // State transitions on timer completion
      if (this.state !== STATES.IDLE && this.stateTime >= this.phaseDuration) {
        this._advanceState();
      }
    }

    _advanceState() {
      switch (this.state) {
        case STATES.TRIGGERED:
          this._enter(STATES.PEEKING);
          break;

        case STATES.PEEKING:
          if (this.variant === VARIANTS.FAKE_OUT) {
            this._enter(STATES.FAKE_OUT_CLOSE);
          } else if (this.variant === VARIANTS.CURSOR_SLAP && !this.slapCompleted) {
            this._enter(STATES.SLAPPING_CURSOR);
          } else {
            this._enter(STATES.EXTENDING);
          }
          break;

        case STATES.FAKE_OUT_CLOSE:
          this._enter(STATES.FAKE_OUT_WAIT);
          break;

        case STATES.FAKE_OUT_WAIT:
          this.audio.playHatchOpen(2.1);
          this.audio.playHuff(null, this.irritation);
          this.physics.kickBox(-3.5, -4.5, -0.018);
          this.fx.shake(0.5);
          this.fx.kick(-2.2, -1.8);
          this._enter(STATES.EXTENDING);
          break;

        case STATES.SLAPPING_CURSOR:
          this._enter(STATES.SLAP_HOLD);
          break;

        case STATES.SLAP_HOLD:
          this._enter(STATES.EXTENDING);
          break;

        case STATES.EXTENDING:
          if (this.variant === VARIANTS.HESITATION && !this.fastReflex) {
            this._enter(STATES.HOVERING);
          } else {
            this._enter(STATES.STRIKING);
          }
          break;

        case STATES.HOVERING:
          this._enter(STATES.STRIKING);
          break;

        case STATES.STRIKING:
          if (this.variant === VARIANTS.DOUBLE_TAP) {
            this._enter(STATES.DOUBLE_TAP_BACK);
          } else {
            this._enter(STATES.RETRACTING);
          }
          break;

        case STATES.DOUBLE_TAP_BACK:
          this._enter(STATES.DOUBLE_TAP_HIT);
          break;

        case STATES.DOUBLE_TAP_HIT:
          this._enter(STATES.RETRACTING);
          break;

        case STATES.ROBBED:
          this._enter(STATES.CLOSING);
          break;

        case STATES.RETRACTING:
          this._enter(STATES.CLOSING);
          break;

        case STATES.CLOSING:
          this._enter(STATES.IDLE);
          break;
      }
    }
  }

  global.CAT_STATES = STATES;
  global.CAT_VARIANTS = VARIANTS;
  global.CatMachineFSM = CatMachineFSM;
})(window);
