/**
 * CATGPT Mk.II — Spring-Damper Physics & Articulation Engine
 * Drives tactile switch snap/bounce, hatch inertia, paw kinematics,
 * chassis recoil, odometer drum rolling, and screen shake trauma.
 */
(function (global) {
  'use strict';

  class Spring {
    constructor(value = 0, stiffness = 260, damping = 22) {
      this.value = value;
      this.target = value;
      this.velocity = 0;
      this.stiffness = stiffness;
      this.damping = damping;
    }

    set(target, stiffness, damping) {
      this.target = target;
      if (stiffness !== undefined) this.stiffness = stiffness;
      if (damping !== undefined) this.damping = damping;
    }

    impulse(v) {
      this.velocity += v;
    }

    step(dt) {
      // Sub-step for rock-solid stability even at 30fps or high stiffness
      const subSteps = 2;
      const h = dt / subSteps;
      for (let i = 0; i < subSteps; i++) {
        const force = (this.target - this.value) * this.stiffness;
        const accel = force - this.velocity * this.damping;
        this.velocity += accel * h;
        this.value += this.velocity * h;
      }
      return this.value;
    }
  }

  class PhysicsEngine {
    constructor() {
      // Toggle switch: -1 = OFF (left/down), +1 = ON (right/up)
      this.switchAngle = new Spring(-1, 520, 26);

      // Hatch lid: 0 = shut, 1 = fully open (~82 deg)
      this.hatch = new Spring(0, 220, 19);

      // Paw position in normalized box coordinates:
      // (0, 0) = hidden inside hatch cavity
      // (1, 0) = directly over the toggle switch
      this.pawX = new Spring(0, 210, 22);
      this.pawY = new Spring(0, 210, 22);
      this.pawExtend = new Spring(0, 200, 20); // 0 hidden -> 1 emerged
      this.pawPress = new Spring(0, 320, 22);  // downward press onto switch
      this.pawSpread = new Spring(0, 180, 18); // toe splay / claw threat

      // Chassis micro-recoil & breathing
      this.boxX = new Spring(0, 340, 20);
      this.boxY = new Spring(0, 340, 20);
      this.boxTilt = new Spring(0, 300, 18);

      // Mechanical odometer wheel smooth roll
      this.odometerValue = 0;
      this.odometerTarget = 0;

      // Screen shake trauma [0..1]
      this.trauma = 0;
      this.shakeX = 0;
      this.shakeY = 0;
      this.shakeRot = 0;

      // Idle breathing clock
      this.time = 0;
      this.breathOffset = 0;
      this.purrVib = 0;

      // Cat eye state (0 = closed/hidden, 1 = open)
      this.eyeOpen = new Spring(0, 140, 16);
      this.eyeLookX = new Spring(0, 120, 16);
      this.eyeLookY = new Spring(0, 120, 16);
      this.blinkTimer = 2.4;
      this.blinkPhase = 0; // 0 = open, 1 = closed blink
    }

    addTrauma(amount) {
      this.trauma = Math.min(1.0, this.trauma + amount);
    }

    kickBox(dx, dy, tilt) {
      this.boxX.impulse(dx);
      this.boxY.impulse(dy);
      this.boxTilt.impulse(tilt);
    }

    step(dt, stateInfo) {
      this.time += dt;

      // Step all springs
      this.switchAngle.step(dt);
      this.hatch.step(dt);
      // Clamp hatch floor with realistic bounce if slamming shut
      if (this.hatch.value < 0) {
        this.hatch.value = 0;
        if (this.hatch.velocity < -1.2) {
          this.hatch.velocity = -this.hatch.velocity * 0.24;
        } else {
          this.hatch.velocity = 0;
        }
      }
      if (this.hatch.value > 1.18) {
        this.hatch.value = 1.18;
        this.hatch.velocity *= -0.2;
      }

      this.pawX.step(dt);
      this.pawY.step(dt);
      this.pawExtend.step(dt);
      this.pawPress.step(dt);
      this.pawSpread.step(dt);

      this.boxX.step(dt);
      this.boxY.step(dt);
      this.boxTilt.step(dt);

      this.eyeOpen.step(dt);
      this.eyeLookX.step(dt);
      this.eyeLookY.step(dt);

      // Natural blinking
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.blinkTimer = 2.2 + Math.random() * 3.4;
        this.blinkPhase = 1.0;
      }
      if (this.blinkPhase > 0) {
        this.blinkPhase = Math.max(0, this.blinkPhase - dt * 8.5);
      }

      // Smooth mechanical odometer drum roll
      const diff = this.odometerTarget - this.odometerValue;
      if (Math.abs(diff) > 0.001) {
        this.odometerValue += diff * Math.min(1, dt * 11);
      } else {
        this.odometerValue = this.odometerTarget;
      }

      // Subtle idle breathing & purr micro-vibration
      const breathingFreq = stateInfo && stateInfo.irritation > 0.6 ? 2.6 : 1.15;
      this.breathOffset = Math.sin(this.time * breathingFreq) * 0.7;
      if (stateInfo && stateInfo.purring) {
        this.purrVib = Math.sin(this.time * 26 * Math.PI * 2) * 0.45;
      } else {
        this.purrVib *= 0.85;
      }

      // Screen shake trauma decay (squared for snappy feel)
      if (this.trauma > 0.001) {
        const shake = this.trauma * this.trauma;
        this.shakeX = (Math.random() * 2 - 1) * 14 * shake;
        this.shakeY = (Math.random() * 2 - 1) * 11 * shake;
        this.shakeRot = (Math.random() * 2 - 1) * 0.018 * shake;
        this.trauma = Math.max(0, this.trauma - dt * 2.4);
      } else {
        this.trauma = 0;
        this.shakeX = 0;
        this.shakeY = 0;
        this.shakeRot = 0;
      }
    }
  }

  global.Spring = Spring;
  global.PhysicsEngine = PhysicsEngine;
})(window);
