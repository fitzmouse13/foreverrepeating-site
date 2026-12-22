/**
 * CATGPT Mk.II — Mirth & Visual FX Layer (`CatFX`)
 * Ported from C-1 and anchored cleanly to Mk.II's layout (left-side hatch, right-side switch).
 * Provides:
 *   - Camera trauma shake (with prefers-reduced-motion 0.25x scaling), spring impulse kicks,
 *     and 23 Hz purr shiver
 *   - Floating italicized monospace captions anchored above the left-side hatch
 *   - Popping red comic cross-vein anger marks near the left-side hatch (level >= 4)
 *   - Ginger fur puffs, radial impact lines/rings, and white slam flashes
 *   - Ambient drifting studio dust motes
 *   - Fake OS arrow cursor capture, ballistic bounce with motion trail + plink/shake,
 *     and elastic return pop during Cursor Slap
 */
(function (global) {
  'use strict';

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rand = (a, b) => a + Math.random() * (b - a);
  const TAU = Math.PI * 2;

  const DEFEAT_CAPTIONS = ['*mrrp*', '*mrrp*', '*mrp.*', '*huff*', '*hmph.*', '*sigh*', '*SIGH.*'];

  class CatFX {
    constructor(deps) {
      deps = deps || {};
      this.audio = deps.audio || null;
      this.pointer = deps.pointer || { valid: false, type: 'mouse', x: 0, y: 0, vx: 0, vy: 0 };
      this.setSystemCursor = deps.setSystemCursor || function () {};
      this.reduced = !!deps.reducedMotion;

      this.t = 0;
      this.trauma = 0;
      this.k = { x: 0, y: 0, vx: 0, vy: 0 };
      this.flash = 0;
      this.purr = 0;

      this.parts = [];
      this.captions = [];
      this.dust = [];

      this.width = window.innerWidth || 1000;
      this.height = window.innerHeight || 760;
      this.bounds = { x0: 14, y0: 14, x1: this.width - 14, y1: this.height - 14 };
      this.geo = {
        scale: 1,
        hatchX: 260,
        hatchY: 260,
        hatchW: 196,
        hatchH: 162,
        switchX: 560,
        switchY: 340
      };

      for (let i = 0; i < 16; i++) {
        this.dust.push(this._makeMote(true));
      }

      // Fake cursor state machine: 'real' | 'tracking' | 'flying' | 'gone' | 'returning'
      const fx = this;
      this.cur = {
        mode: 'real',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        rot: 0,
        vr: 0,
        age: 0,
        bounces: 0,
        scale: 1
      };

      this.cursor = {
        capture() {
          if (fx.cur.mode !== 'real') return;
          if (!fx.pointer.valid || fx.pointer.type === 'touch') return;
          fx.cur.mode = 'tracking';
          fx.cur.x = fx.pointer.x;
          fx.cur.y = fx.pointer.y;
          fx.cur.rot = 0;
          fx.cur.scale = 1;
          fx.setSystemCursor(false);
        },
        shoo(vx, vy) {
          const c = fx.cur;
          if (c.mode !== 'tracking') return;
          c.mode = 'flying';
          c.x = fx.pointer.x;
          c.y = fx.pointer.y;
          c.vx = vx;
          c.vy = vy;
          c.vr = (vx >= 0 ? 1 : -1) * rand(9, 15);
          c.rot = 0;
          c.age = 0;
          c.bounces = 0;
        },
        release() {
          if (fx.cur.mode === 'tracking') {
            fx.cur.mode = 'real';
            fx.cur.scale = 1;
            fx.setSystemCursor(true);
          }
        },
        isCaptured() {
          return fx.cur.mode !== 'real';
        }
      };
    }

    setReducedMotion(reduced) {
      this.reduced = !!reduced;
    }

    setGeometry(geo, width, height) {
      if (geo) this.geo = geo;
      if (width && height) {
        this.width = width;
        this.height = height;
        this.bounds = { x0: 14, y0: 14, x1: width - 14, y1: height - 14 };
      }
    }

    _makeMote(init) {
      const w = this.width || 1000;
      const h = this.height || 760;
      return {
        x: rand(w * 0.12, w * 0.88),
        y: init ? rand(h * 0.12, h * 0.88) : rand(h * 0.72, h * 0.96),
        vx: rand(-2.2, 2.2),
        vy: -rand(2.2, 7.5),
        r: rand(0.7, 1.8),
        a: rand(0.12, 0.32),
        ph: rand(0, TAU)
      };
    }

    // ---- Left-side hatch anchor helpers (matches PAN_HATCH = -0.24) ---------------------

    _hatchCaptionPoint() {
      const g = this.geo;
      const s = g.scale || 1;
      return {
        x: g.hatchX + g.hatchW * 0.5 + rand(-26, 26) * s,
        y: g.hatchY - 14 * s + rand(-8, 8) * s
      };
    }

    _hatchFurPoint() {
      const g = this.geo;
      const s = g.scale || 1;
      return {
        x: g.hatchX + g.hatchW * 0.86 + rand(-10, 10) * s,
        y: g.hatchY + g.hatchH * 0.48 + rand(-14, 14) * s
      };
    }

    _hatchAngerPoint() {
      const g = this.geo;
      const s = g.scale || 1;
      return {
        x: g.hatchX + g.hatchW * 0.18,
        y: g.hatchY - 18 * s
      };
    }

    // ---- Public FX Triggers -------------------------------------------------------------

    shake(amount) {
      this.trauma = Math.min(1, this.trauma + amount * 0.55);
    }

    kick(dx, dy) {
      const scale = this.reduced ? 0.35 : 1;
      this.k.vx += dx * 55 * scale;
      this.k.vy += dy * 55 * scale;
    }

    /** Spawn an italicized monospace caption rising above the left-side hatch */
    caption(text, x, y) {
      const pt = (x == null || y == null) ? this._hatchCaptionPoint() : { x, y };
      this.captions.push({
        text,
        x: pt.x,
        y: pt.y,
        t: 0,
        life: 1.5,
        rot: rand(-0.11, 0.11)
      });
      if (this.captions.length > 4) this.captions.shift();
    }

    /** Full defeat juice burst: shake, kick, ginger fur puffs, slam flash, caption, anger mark */
    defeat(opts) {
      const o = opts || {};
      const power = o.power != null ? o.power : 1;
      const level = clamp(o.level | 0, 0, 6);

      this.shake(0.45 + 0.5 * power + 0.08 * level);
      this.kick(-4.5 * power, 2.0);
      this.puff(Math.round(3 + 4 * power));
      this.flash = Math.min(0.32, 0.18 * power * (this.reduced ? 0.25 : 1));
      this.caption(DEFEAT_CAPTIONS[level]);
      if (level >= 4) {
        this.anger();
      }
    }

    /** Spawn brief curved ginger fur tufts anchored to the left-side hatch */
    puff(n, x, y) {
      const count = Math.max(1, n | 0);
      const pt = (x == null || y == null) ? this._hatchFurPoint() : { x, y };
      const s = this.geo.scale || 1;
      for (let i = 0; i < count; i++) {
        const a = rand(-1.0, 0.9) - Math.PI * 0.42;
        this.parts.push({
          kind: 'fur',
          x: pt.x + rand(-6, 6) * s,
          y: pt.y + rand(-6, 6) * s,
          vx: Math.cos(a) * rand(36, 130) * s,
          vy: Math.sin(a) * rand(36, 120) * s,
          rot: rand(0, TAU),
          vr: rand(-6.5, 6.5),
          life: rand(0.5, 1.0),
          t: 0,
          s: rand(5, 11) * s
        });
      }
    }

    /** Radial comic impact burst + expanding ring (used on Cursor Slap) */
    impact(x, y) {
      const s = this.geo.scale || 1;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + rand(-0.2, 0.2);
        this.parts.push({
          kind: 'line',
          x,
          y,
          a,
          r0: rand(14, 24) * s,
          r1: rand(34, 56) * s,
          life: 0.28,
          t: 0
        });
      }
      this.parts.push({ kind: 'ring', x, y, life: 0.3, t: 0, s });
    }

    /** Popping red cross-vein comic anger mark near the left-side hatch */
    anger() {
      const pt = this._hatchAngerPoint();
      this.parts.push({
        kind: 'anger',
        x: pt.x,
        y: pt.y,
        life: 1.15,
        t: 0,
        s: this.geo.scale || 1
      });
    }

    // ---- Simulation ---------------------------------------------------------------------

    update(dt, purrLevel) {
      this.t += dt;
      this.trauma = Math.max(0, this.trauma - dt * 1.7);

      // Damped spring for camera impulse kick
      const k = this.k;
      const K = 260;
      const Cc = 15;
      k.vx += (-K * k.x - Cc * k.vx) * dt;
      k.vy += (-K * k.y - Cc * k.vy) * dt;
      k.x += k.vx * dt;
      k.y += k.vy * dt;

      this.flash = Math.max(0, this.flash - dt * 1.4);
      this.purr = purrLevel ? 1 : 0;

      // Particles
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i];
        p.t += dt;
        if (p.t >= p.life) {
          this.parts.splice(i, 1);
          continue;
        }
        if (p.kind === 'fur') {
          p.vy += 260 * dt;
          p.vx *= Math.max(0, 1 - 1.6 * dt);
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot += p.vr * dt;
        }
      }

      // Captions
      for (let i = this.captions.length - 1; i >= 0; i--) {
        const c = this.captions[i];
        c.t += dt;
        if (c.t >= c.life) this.captions.splice(i, 1);
      }

      // Ambient dust motes
      const topLimit = Math.max(30, this.height * 0.08);
      for (let i = 0; i < this.dust.length; i++) {
        const d = this.dust[i];
        d.x += (d.vx + Math.sin(this.t * 0.4 + d.ph) * 3) * dt;
        d.y += d.vy * dt;
        if (d.y < topLimit) {
          this.dust[i] = this._makeMote(false);
        }
      }

      this._updateCursor(dt);
    }

    _updateCursor(dt) {
      const c = this.cur;
      const p = this.pointer;
      const b = this.bounds;

      if (c.mode === 'tracking') {
        c.x = p.x;
        c.y = p.y;
      } else if (c.mode === 'flying') {
        c.age += dt;
        c.vy += 1500 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.vr * dt;
        c.vx *= Math.max(0, 1 - 0.25 * dt);

        let hit = false;
        if (c.x < b.x0) { c.x = b.x0; c.vx = Math.abs(c.vx) * 0.6; hit = true; }
        if (c.x > b.x1) { c.x = b.x1; c.vx = -Math.abs(c.vx) * 0.6; hit = true; }
        if (c.y < b.y0) { c.y = b.y0; c.vy = Math.abs(c.vy) * 0.6; hit = true; }
        if (c.y > b.y1) { c.y = b.y1; c.vy = -Math.abs(c.vy) * 0.55; hit = true; }

        if (hit) {
          c.bounces++;
          c.vr *= 0.8;
          if (this.audio && this.audio.plink) {
            this.audio.plink(Math.hypot(c.vx, c.vy));
          }
          this.shake(0.12);
        }

        if (c.age > 1.9 || (c.bounces >= 4 && c.age > 1.0)) {
          c.mode = 'gone';
          c.age = 0;
        }
      } else if (c.mode === 'gone') {
        c.age += dt;
        if (c.age > 0.55) {
          c.mode = 'returning';
          c.age = 0;
          if (this.audio && this.audio.pop) {
            this.audio.pop();
          }
        }
      } else if (c.mode === 'returning') {
        c.age += dt;
        c.x = p.x;
        c.y = p.y;
        const u = clamp(c.age / 0.28, 0, 1);
        c.scale = 1 + Math.sin(u * Math.PI) * 0.6 * (1 - u * 0.5);
        if (c.age > 0.28) {
          c.mode = 'real';
          c.scale = 1;
          this.setSystemCursor(true);
        }
      }
    }

    /** Camera offset & rotation for this frame (respects prefers-reduced-motion) */
    camera() {
      const tr = this.trauma * this.trauma * (this.reduced ? 0.25 : 1);
      const t = this.t;
      const n = (f, ph) => Math.sin(t * f + ph) * 0.6 + Math.sin(t * f * 2.31 + ph * 1.7) * 0.4;
      const shiver = (this.purr || 0) * (this.reduced ? 0.1 : 0.35) * Math.sin(t * TAU * 23);
      return {
        x: this.k.x + tr * 13 * n(47, 0.3) + shiver,
        y: this.k.y + tr * 10 * n(53, 1.9),
        rot: tr * 0.012 * n(41, 2.7)
      };
    }

    // ---- Drawing ------------------------------------------------------------------------

    /** Subtle ambient studio dust motes behind the machine */
    drawBackParticles(ctx) {
      if (this.reduced) return;
      ctx.save();
      for (const d of this.dust) {
        ctx.globalAlpha = d.a * (0.6 + 0.4 * Math.sin(this.t + d.ph));
        ctx.fillStyle = '#fffdf8';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    /** Fur puffs, impact lines/rings, anger marks, floating captions, and slam flash */
    drawFront(ctx) {
      const scale = this.geo.scale || 1;
      ctx.save();

      for (const p of this.parts) {
        const u = p.t / p.life;
        if (p.kind === 'fur') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = 1 - u * u;
          ctx.strokeStyle = '#e8943f';
          ctx.lineWidth = 2.2 * scale;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-p.s, 0);
          ctx.quadraticCurveTo(0, -p.s * 0.5, p.s, 0);
          ctx.stroke();

          ctx.strokeStyle = '#f6b26b';
          ctx.lineWidth = 1.2 * scale;
          ctx.beginPath();
          ctx.moveTo(-p.s * 0.6, -1);
          ctx.quadraticCurveTo(0, -p.s * 0.6, p.s * 0.7, -1);
          ctx.stroke();
          ctx.restore();
        } else if (p.kind === 'line') {
          const e = 1 - Math.pow(1 - u, 3);
          ctx.globalAlpha = 1 - u;
          ctx.strokeStyle = '#2a1a12';
          ctx.lineWidth = 3 * scale;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.x + Math.cos(p.a) * (p.r0 + e * 10 * scale), p.y + Math.sin(p.a) * (p.r0 + e * 10 * scale));
          ctx.lineTo(p.x + Math.cos(p.a) * (p.r1 * e + p.r0 * (1 - e)), p.y + Math.sin(p.a) * (p.r1 * e + p.r0 * (1 - e)));
          ctx.stroke();
        } else if (p.kind === 'ring') {
          ctx.globalAlpha = (1 - u) * 0.72;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 4 * (1 - u) * (p.s || scale);
          ctx.beginPath();
          ctx.arc(p.x, p.y, (10 + u * 60) * (p.s || scale), 0, TAU);
          ctx.stroke();
        } else if (p.kind === 'anger') {
          const pop = Math.min(1, u * 6);
          const a = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1;
          const sz = (0.6 + 0.4 * pop + Math.sin(u * 30) * 0.04) * (p.s || scale);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.scale(sz, sz);
          ctx.globalAlpha = a;
          ctx.strokeStyle = '#e8321f';
          ctx.lineWidth = 4.5;
          ctx.lineCap = 'round';
          for (let q = 0; q < 4; q++) {
            const sx = q % 2 ? 1 : -1;
            const sy = q < 2 ? 1 : -1;
            ctx.beginPath();
            ctx.moveTo(sx * 4, sy * 14);
            ctx.quadraticCurveTo(sx * 4, sy * 4, sx * 14, sy * 4);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // Floating italicized monospace captions above the left-side hatch
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const fontSize = Math.round(16.5 * scale);
      ctx.font = `italic 600 ${fontSize}px ui-monospace, "SF Mono", Menlo, Consolas, "DejaVu Sans Mono", monospace`;

      for (const c of this.captions) {
        const u = c.t / c.life;
        const a = u < 0.12 ? u / 0.12 : u > 0.65 ? 1 - (u - 0.65) / 0.35 : 1;
        ctx.save();
        ctx.translate(c.x, c.y - u * 28 * scale);
        ctx.rotate(c.rot);
        ctx.globalAlpha = a * 0.85;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.74)';
        ctx.fillText(c.text, 1, 2);
        ctx.fillStyle = '#3a2418';
        ctx.fillText(c.text, 0, 0);
        ctx.restore();
      }
      ctx.restore();

      // Subtle white flash on hard slams
      if (this.flash > 0.01) {
        ctx.save();
        ctx.globalAlpha = this.flash;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-100, -100, this.width + 200, this.height + 200);
        ctx.restore();
      }
    }

    /** Flying / tracking / returning fake OS arrow cursor */
    drawCursor(ctx) {
      const c = this.cur;
      if (c.mode !== 'tracking' && c.mode !== 'flying' && c.mode !== 'returning') return;
      ctx.save();
      ctx.translate(c.x, c.y);
      if (c.mode === 'flying') {
        ctx.rotate(c.rot);
        // 3-step motion trail
        ctx.globalAlpha = 0.18;
        for (let i = 1; i <= 3; i++) {
          ctx.save();
          ctx.translate(-c.vx * 0.012 * i, -c.vy * 0.012 * i);
          this._drawArrow(ctx, 1);
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }
      this._drawArrow(ctx, c.scale);
      ctx.restore();
    }

    _drawArrow(ctx, s) {
      ctx.save();
      ctx.scale(s * 1.15, s * 1.15);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 17);
      ctx.lineTo(4.2, 13.2);
      ctx.lineTo(7.2, 20);
      ctx.lineTo(10, 18.8);
      ctx.lineTo(7.1, 12.2);
      ctx.lineTo(12.5, 12.2);
      ctx.closePath();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#111111';
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
    }
  }

  global.CatFX = CatFX;
})(window);
