/**
 * CATGPT Mk.II — High-DPI Industrial Studio Renderer
 * Teenage Engineering meets an irritable housecat in a mahogany-and-aluminum box.
 * Procedural wood grain & brushed aluminum textures, 3D foreshortened hatch,
 * glowing eyes in the dark cavity, articulated furry cat paw with toe beans & claws,
 * tactile 3D toggle switch, mechanical rolling drum odometer, and cursor-slap FX.
 */
(function (global) {
  'use strict';

  class CatRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = 0;
      this.height = 0;

      // Cached layout geometry in logical CSS pixels (recomputed on resize)
      this.geo = {};

      // Hover state for tactile switch glow
      this.switchHovered = false;

      // Pre-rendered procedural material patterns
      this.aluminumPattern = null;
      this.woodPattern = null;
      this._buildTextures();
      this.resize();
    }

    _buildTextures() {
      // 1. Brushed Anodized Aluminum (fine horizontal grain)
      const al = document.createElement('canvas');
      al.width = 256;
      al.height = 128;
      const actx = al.getContext('2d');
      actx.fillStyle = '#cfccc4';
      actx.fillRect(0, 0, 256, 128);
      for (let y = 0; y < 128; y++) {
        const lum = (Math.random() - 0.5) * 14;
        actx.fillStyle = lum > 0
          ? `rgba(255,255,255,${(lum / 255).toFixed(3)})`
          : `rgba(40,35,30,${(-lum / 255).toFixed(3)})`;
        actx.fillRect(0, y, 256, 1);
      }
      // Subtle micro-speckle
      for (let i = 0; i < 600; i++) {
        actx.fillStyle = `rgba(255,255,255,${(Math.random() * 0.05).toFixed(3)})`;
        actx.fillRect(Math.random() * 256, Math.random() * 128, 18 + Math.random() * 30, 1);
      }
      this.aluminumPattern = this.ctx.createPattern(al, 'repeat');

      // 2. Warm Mahogany / Walnut End-Cheek Wood Grain
      const wd = document.createElement('canvas');
      wd.width = 160;
      wd.height = 256;
      const wctx = wd.getContext('2d');
      const wGrad = wctx.createLinearGradient(0, 0, 160, 0);
      wGrad.addColorStop(0, '#5a311e');
      wGrad.addColorStop(0.45, '#6f3e26');
      wGrad.addColorStop(0.75, '#542c1a');
      wGrad.addColorStop(1, '#442213');
      wctx.fillStyle = wGrad;
      wctx.fillRect(0, 0, 160, 256);

      // Organic wood fibers
      for (let x = 0; x < 160; x += 2) {
        wctx.beginPath();
        wctx.strokeStyle = x % 4 === 0
          ? 'rgba(32, 14, 6, 0.22)'
          : 'rgba(156, 94, 58, 0.14)';
        wctx.lineWidth = 1 + Math.random() * 1.6;
        wctx.moveTo(x, 0);
        const wave = (Math.random() - 0.5) * 8;
        wctx.bezierCurveTo(x + wave, 85, x - wave, 170, x + wave * 0.5, 256);
        wctx.stroke();
      }
      this.woodPattern = this.ctx.createPattern(wd, 'repeat');
    }

    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = this.canvas.getBoundingClientRect();
      this.width = rect.width > 0 ? rect.width : window.innerWidth;
      this.height = rect.height > 0 ? rect.height : window.innerHeight;
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this._computeGeometry();
    }

    /** Map viewport clientX/clientY into logical canvas coordinates using getBoundingClientRect() */
    clientToCanvas(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = rect.width > 0 ? (this.canvas.width / rect.width) / this.dpr : 1;
      const scaleY = rect.height > 0 ? (this.canvas.height / rect.height) / this.dpr : 1;
      return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY
      };
    }

    _computeGeometry() {
      const w = this.width;
      const h = this.height;
      // Scale box cleanly to viewport (generous on ~390px mobile, unchanged 1.22 cap on desktop)
      const scale = Math.min((w - 36) / 480, h / 520, 1.22);
      const boxW = 480 * scale;
      const topH = 210 * scale;
      const frontH = 104 * scale;
      const cheekW = 28 * scale;

      const cx = w * 0.5;
      const cy = h * 0.54;
      const topY = cy - topH * 0.52;
      const leftX = cx - boxW * 0.5;

      // Hatch recess on left half of top deck
      const hatchX = leftX + cheekW + 24 * scale;
      const hatchY = topY + 24 * scale;
      const hatchW = 196 * scale;
      const hatchH = topH - 48 * scale;

      // Toggle switch on right half of top deck
      const switchX = leftX + boxW - cheekW - 102 * scale;
      const switchY = topY + topH * 0.5;
      const switchRadius = 46 * scale;

      // Paw anchor inside hatch cavity
      const pawOriginX = hatchX + hatchW * 0.46;
      const pawOriginY = hatchY + hatchH * 0.52;

      this.geo = {
        scale,
        cx,
        cy,
        boxW,
        topH,
        frontH,
        cheekW,
        leftX,
        topY,
        hatchX,
        hatchY,
        hatchW,
        hatchH,
        switchX,
        switchY,
        switchRadius,
        pawOriginX,
        pawOriginY
      };
    }

    /** Hit-test toggle switch in logical canvas coords (generous touch target on mobile) */
    hitTestSwitch(canvasX, canvasY, isTouch) {
      const g = this.geo;
      const dx = canvasX - g.switchX;
      // Slight upward bias accounts for the raised 3D toggle bat silhouette
      const dy = canvasY - (g.switchY - 4 * g.scale);
      const maxClearance = Math.max(0, g.switchX - (g.hatchX + g.hatchW) - 4 * g.scale);
      const baseR = Math.max(g.switchRadius * 1.65, isTouch ? 50 : 40);
      const hitR = maxClearance > 0 ? Math.min(baseR, maxClearance) : baseR;
      return Math.hypot(dx, dy) <= hitR;
    }

    /** Hit-test the enclosure cabinet body in logical canvas coords (for rapping/knocking) */
    hitTestBox(canvasX, canvasY) {
      const g = this.geo;
      return (
        canvasX >= g.leftX &&
        canvasX <= g.leftX + g.boxW &&
        canvasY >= g.topY &&
        canvasY <= g.topY + g.topH + g.frontH
      );
    }

    /** Convert logical canvas coordinates to normalized paw coordinates (0,0=hatch, 1,0=switch) */
    screenToPawNorm(canvasX, canvasY) {
      const g = this.geo;
      const spanX = Math.max(1, g.switchX - g.pawOriginX);
      return {
        x: (canvasX - g.pawOriginX) / spanX,
        y: (canvasY - g.pawOriginY) / spanX
      };
    }

    render(physics, fsm, fx) {
      const ctx = this.ctx;
      const g = this.geo;
      const cam = fx ? fx.camera() : { x: 0, y: 0, rot: 0 };

      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // 1. Studio tabletop backdrop + subtle ambient dust motes
      this._drawStudioDesk(ctx);
      if (fx) fx.drawBackParticles(ctx);

      // Apply camera trauma shake + impulse kick + 23Hz purr shiver + chassis recoil
      ctx.save();
      ctx.translate(g.cx + cam.x + physics.shakeX, g.cy + cam.y + physics.shakeY);
      ctx.rotate(cam.rot + physics.shakeRot + physics.boxTilt.value);
      ctx.translate(
        -g.cx + physics.boxX.value + (fx ? 0 : physics.purrVib),
        -g.cy + physics.boxY.value + physics.breathOffset * 0.45
      );

      // 2. Grounded studio contact shadow
      this._drawDeskShadow(ctx, g, physics);

      // 3. Main Chassis: Mahogany side cheeks + Anodized Aluminum Deck & Front Panel
      this._drawChassis(ctx, g, physics, fsm);

      // 4. Recessed Hatch Cavity + Expressive Cat Eyes in the Darkness
      this._drawHatchCavity(ctx, g, physics, fsm);

      // 5. Chunky Toggle Switch Assembly (on right half of deck)
      this._drawToggleSwitchBase(ctx, g, physics, fsm);

      // 6. Articulated Furry Cat Paw (emerges from left-side hatch cavity)
      if (physics.pawExtend.value > 0.015) {
        this._drawCatPaw(ctx, g, physics, fsm);
      }

      // 7. Hinged Aluminum Hatch Lid (left-hinged, swings open leftward)
      this._drawHatchLid(ctx, g, physics);

      // 8. World-space Mirth FX (fur puffs, anger marks, captions, impact bursts, slam flash)
      if (fx) fx.drawFront(ctx);

      ctx.restore();

      // 9. Screen-space Paw-Print Smudge & Flying Fake Cursor
      this._drawSlapFX(ctx, fsm);
      if (fx) fx.drawCursor(ctx);

      ctx.restore();
    }

    _drawStudioDesk(ctx) {
      const w = this.width;
      const h = this.height;
      const grad = ctx.createRadialGradient(
        w * 0.48, h * 0.32, 30,
        w * 0.5, h * 0.55, Math.max(w, h) * 0.85
      );
      grad.addColorStop(0, '#f3efe6');
      grad.addColorStop(0.55, '#e5dfd3');
      grad.addColorStop(1, '#cfc8b9');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle architectural horizon line
      const horizonY = this.geo.topY + this.geo.topH * 0.35;
      const hGrad = ctx.createLinearGradient(0, horizonY - 2, 0, horizonY + 120);
      hGrad.addColorStop(0, 'rgba(90, 78, 62, 0.045)');
      hGrad.addColorStop(1, 'rgba(90, 78, 62, 0)');
      ctx.fillStyle = hGrad;
      ctx.fillRect(0, horizonY, w, 120);
    }

    _drawDeskShadow(ctx, g, physics) {
      const s = g.scale;
      const totalH = g.topH + g.frontH;
      const x = g.leftX;
      const y = g.topY;

      // Soft ambient drop shadow
      ctx.save();
      ctx.fillStyle = 'rgba(34, 24, 15, 0.22)';
      ctx.filter = `blur(${Math.round(24 * s)}px)`;
      this._roundRect(ctx, x - 6 * s, y + totalH - 22 * s, g.boxW + 12 * s, 44 * s, 18 * s);
      ctx.fill();
      ctx.restore();

      // Tight contact occlusion shadow directly under rubber feet
      ctx.save();
      ctx.fillStyle = 'rgba(26, 18, 10, 0.34)';
      ctx.filter = `blur(${Math.round(6 * s)}px)`;
      this._roundRect(ctx, x + 6 * s, y + totalH - 6 * s, g.boxW - 12 * s, 14 * s, 6 * s);
      ctx.fill();
      ctx.restore();
    }

    _drawChassis(ctx, g, physics, fsm) {
      const s = g.scale;
      const x = g.leftX;
      const y = g.topY;
      const w = g.boxW;
      const topH = g.topH;
      const frontH = g.frontH;
      const cw = g.cheekW;
      const r = 14 * s;

      // Rubber studio feet peeking slightly beneath
      ctx.fillStyle = '#24211e';
      this._roundRect(ctx, x + 28 * s, y + topH + frontH - 3 * s, 40 * s, 9 * s, 4 * s);
      ctx.fill();
      this._roundRect(ctx, x + w - 68 * s, y + topH + frontH - 3 * s, 40 * s, 9 * s, 4 * s);
      ctx.fill();

      // --- FRONT FACE (Anodized Aluminum Lower Fascia) ---
      ctx.save();
      this._roundRect(ctx, x + cw - 2 * s, y + topH - 8 * s, w - cw * 2 + 4 * s, frontH + 8 * s, 10 * s);
      ctx.clip();

      const frontGrad = ctx.createLinearGradient(0, y + topH, 0, y + topH + frontH);
      frontGrad.addColorStop(0, '#9d9990');
      frontGrad.addColorStop(0.14, '#b8b4ab');
      frontGrad.addColorStop(0.86, '#a5a198');
      frontGrad.addColorStop(1, '#858178');
      ctx.fillStyle = frontGrad;
      ctx.fillRect(x, y + topH - 8 * s, w, frontH + 12 * s);

      ctx.globalAlpha = 0.25;
      ctx.fillStyle = this.aluminumPattern;
      ctx.fillRect(x, y + topH - 8 * s, w, frontH + 12 * s);
      ctx.globalAlpha = 1;

      // Subtle dark seam under top lip
      ctx.fillStyle = 'rgba(30, 25, 20, 0.35)';
      ctx.fillRect(x + cw, y + topH, w - cw * 2, 2.5 * s);
      ctx.restore();

      // --- TOP FACEPLATE (Brushed Aluminum Deck) ---
      ctx.save();
      this._roundRect(ctx, x + cw - 2 * s, y, w - cw * 2 + 4 * s, topH, 8 * s);
      ctx.clip();

      const topGrad = ctx.createLinearGradient(x, y, x, y + topH);
      topGrad.addColorStop(0, '#e3e0d8');
      topGrad.addColorStop(0.5, '#d4d0c7');
      topGrad.addColorStop(1, '#c3bfb6');
      ctx.fillStyle = topGrad;
      ctx.fillRect(x, y, w, topH);

      ctx.globalAlpha = 0.35;
      ctx.fillStyle = this.aluminumPattern;
      ctx.fillRect(x, y, w, topH);
      ctx.globalAlpha = 1;

      // Top bevel highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.moveTo(x + cw, y + 1 * s);
      ctx.lineTo(x + w - cw, y + 1 * s);
      ctx.stroke();

      // Bottom edge bevel of top deck
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.5 * s;
      ctx.beginPath();
      ctx.moveTo(x + cw, y + topH - 1 * s);
      ctx.lineTo(x + w - cw, y + topH - 1 * s);
      ctx.stroke();
      ctx.restore();

      // --- MAHOGANY / WALNUT SIDE CHEEKS (Left & Right) ---
      this._drawWoodCheek(ctx, x, y, cw, topH + frontH, r, true, s);
      this._drawWoodCheek(ctx, x + w - cw, y, cw, topH + frontH, r, false, s);

      // --- CORNER HEX SCREWS ON TOP DECK ---
      const screwInsetX = cw + 11 * s;
      const screwInsetY = 11 * s;
      this._drawHexScrew(ctx, x + screwInsetX, y + screwInsetY, 4.2 * s);
      this._drawHexScrew(ctx, x + w - screwInsetX, y + screwInsetY, 4.2 * s);
      this._drawHexScrew(ctx, x + screwInsetX, y + topH - screwInsetY, 4.2 * s);
      this._drawHexScrew(ctx, x + w - screwInsetX, y + topH - screwInsetY, 4.2 * s);

      // --- FRONT FASCIA DETAILS: Nameplate, LED, Status OLED, Mechanical Odometer ---
      this._drawFrontPanelDetails(ctx, g, physics, fsm);
    }

    _drawWoodCheek(ctx, x, y, w, h, r, isLeft, s) {
      ctx.save();
      ctx.beginPath();
      if (isLeft) {
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w, y);
        ctx.lineTo(x + w, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
      } else {
        ctx.moveTo(x, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x, y + h);
      }
      ctx.closePath();
      ctx.clip();

      ctx.fillStyle = this.woodPattern;
      ctx.fillRect(x, y, w, h);

      // 3D cylindrical wood shading
      const shade = ctx.createLinearGradient(x, y, x + w, y);
      if (isLeft) {
        shade.addColorStop(0, 'rgba(255, 220, 185, 0.22)');
        shade.addColorStop(0.25, 'rgba(255, 255, 255, 0.04)');
        shade.addColorStop(0.82, 'rgba(0, 0, 0, 0.14)');
        shade.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
      } else {
        shade.addColorStop(0, 'rgba(0, 0, 0, 0.38)');
        shade.addColorStop(0.18, 'rgba(255, 230, 200, 0.12)');
        shade.addColorStop(0.8, 'rgba(0, 0, 0, 0.1)');
        shade.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
      }
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, w, h);

      // Top chamfer specular sheen
      const topSheen = ctx.createLinearGradient(0, y, 0, y + 18 * s);
      topSheen.addColorStop(0, 'rgba(255, 235, 210, 0.28)');
      topSheen.addColorStop(1, 'rgba(255, 235, 210, 0)');
      ctx.fillStyle = topSheen;
      ctx.fillRect(x, y, w, 18 * s);

      ctx.restore();
    }

    _drawHexScrew(ctx, cx, cy, rad) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      const g = ctx.createLinearGradient(cx - rad, cy - rad, cx + rad, cy + rad);
      g.addColorStop(0, '#a8a49c');
      g.addColorStop(1, '#6f6c65');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = rad * 0.18;
      ctx.stroke();

      // Inner hex socket
      ctx.beginPath();
      const hr = rad * 0.48;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = cx + Math.cos(a) * hr;
        const py = cy + Math.sin(a) * hr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = '#3c3934';
      ctx.fill();
      ctx.restore();
    }

    _drawFrontPanelDetails(ctx, g, physics, fsm) {
      const s = g.scale;
      const fx = g.leftX + g.cheekW;
      const fy = g.topY + g.topH;
      const fw = g.boxW - g.cheekW * 2;
      const fh = g.frontH;

      // 1. Etched Aluminum Nameplate ("CATGPT") on left
      const plateX = fx + 24 * s;
      const plateY = fy + 22 * s;
      const plateW = 128 * s;
      const plateH = 54 * s;

      // Recessed bezel
      ctx.fillStyle = '#252320';
      this._roundRect(ctx, plateX, plateY, plateW, plateH, 5 * s);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.32)';
      ctx.lineWidth = 1 * s;
      ctx.stroke();

      // Orange Teenage Engineering accent bar
      ctx.fillStyle = '#ff4d00';
      ctx.fillRect(plateX + 10 * s, plateY + 12 * s, 4 * s, 16 * s);

      // Nameplate typography
      ctx.fillStyle = '#f2efe9';
      ctx.font = `700 ${Math.round(15 * s)}px ui-monospace, "SF Mono", Menlo, monospace`;
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      ctx.fillText('CATGPT', plateX + 20 * s, plateY + 11 * s);

      // Status micro-readout inside badge
      const statusText = fsm.getStatusLabel();
      ctx.fillStyle = statusText === 'SABOTAGED?'
        ? '#f6c445'
        : (fsm.irritation > 0.6 ? '#ff6a33' : '#9c968c');
      ctx.font = `600 ${Math.round(8.2 * s)}px ui-monospace, "SF Mono", Menlo, monospace`;
      ctx.fillText(statusText, plateX + 10 * s, plateY + 35 * s);

      // 2. Recessed LED Status Indicator (center-left)
      const ledX = plateX + plateW + 28 * s;
      const ledY = fy + fh * 0.5;
      const ledR = 5.5 * s;

      // Bezel ring
      ctx.beginPath();
      ctx.arc(ledX, ledY, ledR + 3 * s, 0, Math.PI * 2);
      ctx.fillStyle = '#5f5c55';
      ctx.fill();

      // LED glow color shifts with state & mood
      let ledColor = '#544a42'; // dim off
      let glowAlpha = 0;
      if (fsm.switchOn) {
        ledColor = '#ff4d00';
        glowAlpha = 0.78;
      } else if (fsm.state !== 'IDLE') {
        ledColor = fsm.irritation > 0.65 ? '#ff2a00' : '#ff8c24';
        glowAlpha = 0.55;
      } else if (fsm.purring) {
        ledColor = '#6bd678';
        glowAlpha = 0.35 + Math.sin(physics.time * 5) * 0.15;
      } else {
        // Subtle idle standby heartbeat
        const pulse = 0.5 + 0.5 * Math.sin(physics.time * 1.8);
        ledColor = `rgba(255, 115, 36, ${(0.25 + pulse * 0.25).toFixed(2)})`;
        glowAlpha = 0.16 * pulse;
      }

      if (glowAlpha > 0.02) {
        ctx.save();
        const glow = ctx.createRadialGradient(ledX, ledY, ledR * 0.2, ledX, ledY, ledR * 4.2);
        glow.addColorStop(0, `rgba(255, 77, 0, ${glowAlpha.toFixed(2)})`);
        glow.addColorStop(1, 'rgba(255, 77, 0, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(ledX, ledY, ledR * 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.beginPath();
      ctx.arc(ledX, ledY, ledR, 0, Math.PI * 2);
      ctx.fillStyle = ledColor;
      ctx.fill();

      // Tiny specular dot on LED lens
      ctx.beginPath();
      ctx.arc(ledX - ledR * 0.3, ledY - ledR * 0.3, ledR * 0.28, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fill();

      // 3. Ventilation / Acoustic Speaker Grille Slots (center)
      const ventX = ledX + 26 * s;
      const ventY = fy + 26 * s;
      ctx.fillStyle = '#33302c';
      for (let i = 0; i < 4; i++) {
        this._roundRect(ctx, ventX + i * 9 * s, ventY, 3.6 * s, 46 * s, 2 * s);
        ctx.fill();
      }

      // 4. Embedded Mechanical Drum Odometer ("DEFEATS: 000") on right
      const odoW = 132 * s;
      const odoH = 54 * s;
      const odoX = fx + fw - odoW - 24 * s;
      const odoY = fy + 22 * s;

      // Label above / inside odometer bezel
      ctx.fillStyle = '#22201d';
      this._roundRect(ctx, odoX, odoY, odoW, odoH, 5 * s);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1 * s;
      ctx.stroke();

      ctx.fillStyle = '#8b857b';
      ctx.font = `600 ${Math.round(7.8 * s)}px ui-monospace, "SF Mono", Menlo, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('DEFEATS', odoX + odoW * 0.5, odoY + 6 * s);

      // 3 Mechanical Rolling Digit Drums
      const drumW = 30 * s;
      const drumH = 29 * s;
      const drumGap = 5 * s;
      const startX = odoX + (odoW - (drumW * 3 + drumGap * 2)) * 0.5;
      const drumY = odoY + 19 * s;

      const val = Math.max(0, Math.min(999, physics.odometerValue));
      const digits = [
        Math.floor(val / 100) % 10,
        Math.floor(val / 10) % 10,
        val % 10
      ];

      for (let i = 0; i < 3; i++) {
        const dx = startX + i * (drumW + drumGap);
        this._drawOdometerDrum(ctx, dx, drumY, drumW, drumH, digits[i], i === 2, s);
      }
    }

    _drawOdometerDrum(ctx, x, y, w, h, floatDigit, isOnes, s) {
      ctx.save();
      this._roundRect(ctx, x, y, w, h, 3 * s);
      ctx.clip();

      // Cylindrical drum shading
      const bg = ctx.createLinearGradient(0, y, 0, y + h);
      bg.addColorStop(0, '#0c0b0a');
      bg.addColorStop(0.22, '#24221f');
      bg.addColorStop(0.5, '#2c2925');
      bg.addColorStop(0.78, '#1e1c1a');
      bg.addColorStop(1, '#090807');
      ctx.fillStyle = bg;
      ctx.fillRect(x, y, w, h);

      const base = Math.floor(floatDigit);
      const frac = floatDigit - base;
      const next = (base + 1) % 10;

      ctx.font = `700 ${Math.round(17 * s)}px ui-monospace, "SF Mono", Menlo, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isOnes ? '#ff6a2b' : '#ebe6dc';

      const cy = y + h * 0.53;
      ctx.fillText(String(base), x + w * 0.5, cy - frac * h);
      if (frac > 0.005) {
        ctx.fillText(String(next), x + w * 0.5, cy + (1 - frac) * h);
      }

      // Subtle glass reflection sheen
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(x, y, w, h * 0.38);
      ctx.restore();
    }

    _drawHatchCavity(ctx, g, physics, fsm) {
      const s = g.scale;
      const x = g.hatchX;
      const y = g.hatchY;
      const w = g.hatchW;
      const h = g.hatchH;

      // Recessed aluminum lip
      ctx.save();
      ctx.fillStyle = '#8b877e';
      this._roundRect(ctx, x - 3 * s, y - 3 * s, w + 6 * s, h + 6 * s, 9 * s);
      ctx.fill();

      // Deep velvet-black interior cavity
      this._roundRect(ctx, x, y, w, h, 7 * s);
      ctx.clip();

      const cavGrad = ctx.createLinearGradient(x, y, x + w, y + h);
      cavGrad.addColorStop(0, '#070606');
      cavGrad.addColorStop(0.65, '#131110');
      cavGrad.addColorStop(1, '#1d1916');
      ctx.fillStyle = cavGrad;
      ctx.fillRect(x, y, w, h);

      // Inner wooden wall rim visible on right/bottom edge
      ctx.strokeStyle = 'rgba(110, 62, 38, 0.35)';
      ctx.lineWidth = 6 * s;
      ctx.strokeRect(x, y, w, h);

      // --- GLOWING CAT EYES IN THE DARKNESS ---
      const openAmt = Math.min(1, physics.hatch.value * 1.6) * physics.eyeOpen.value;
      if (openAmt > 0.08) {
        const eyeCx = x + w * 0.54;
        const eyeCy = y + h * 0.48;
        const sep = 26 * s;
        const blinkScale = 1 - physics.blinkPhase;
        // Eyes narrow into judgmental slits as irritation rises!
        const moodSquint = 1 - fsm.irritation * 0.42;
        const eyeH = Math.max(1.5 * s, 11 * s * openAmt * blinkScale * moodSquint);
        const eyeW = 14 * s;

        const lookX = physics.eyeLookX.value * 4.5 * s;
        const lookY = physics.eyeLookY.value * 3.0 * s;

        [-1, 1].forEach((side) => {
          const ex = eyeCx + side * sep * 0.5;
          const ey = eyeCy;

          // Subtle amber-green tapetum glow
          const glow = ctx.createRadialGradient(ex, ey, 2 * s, ex, ey, 22 * s);
          glow.addColorStop(0, `rgba(255, 205, 85, ${(0.28 * openAmt).toFixed(2)})`);
          glow.addColorStop(1, 'rgba(255, 205, 85, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(ex, ey, 22 * s, 0, Math.PI * 2);
          ctx.fill();

          // Almond eye shape
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(ex, ey, eyeW * 0.55, eyeH * 0.6, side * -0.08, 0, Math.PI * 2);
          ctx.fillStyle = fsm.irritation > 0.7 ? '#f7b733' : '#d6e36b';
          ctx.fill();
          ctx.clip();

          // Vertical cat slit pupil (thinner when annoyed)
          const pupilW = (3.8 - fsm.irritation * 1.6) * s;
          ctx.beginPath();
          ctx.ellipse(ex + lookX, ey + lookY, pupilW, eyeH * 0.65, 0, 0, Math.PI * 2);
          ctx.fillStyle = '#0c0b09';
          ctx.fill();

          // Tiny eye catchlight
          ctx.beginPath();
          ctx.arc(ex + lookX - 1.8 * s, ey + lookY - 1.8 * s, 1.5 * s, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.fill();

          // Angry upper eyelid brow line when irritated
          if (fsm.irritation > 0.35) {
            ctx.fillStyle = '#0c0a09';
            ctx.beginPath();
            ctx.moveTo(ex - eyeW, ey - eyeH);
            ctx.lineTo(ex + eyeW, ey - eyeH);
            const drop = fsm.irritation * 7 * s;
            ctx.lineTo(ex + eyeW, ey - eyeH * 0.35 + (side === -1 ? drop : -drop * 0.2));
            ctx.lineTo(ex - eyeW, ey - eyeH * 0.35 + (side === 1 ? drop : -drop * 0.2));
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        });
      }

      ctx.restore();
    }

    _drawToggleSwitchBase(ctx, g, physics, fsm) {
      const s = g.scale;
      const sx = g.switchX;
      const sy = g.switchY;
      const r = g.switchRadius;

      // Silkscreened OFF / ON legends
      ctx.save();
      ctx.font = `700 ${Math.round(10.5 * s)}px ui-monospace, "SF Mono", Menlo, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // OFF label (left)
      ctx.fillStyle = !fsm.switchOn ? '#38322b' : 'rgba(56, 50, 43, 0.38)';
      ctx.fillText('OFF', sx - r * 1.38, sy);

      // ON label (right)
      ctx.fillStyle = fsm.switchOn ? '#ff4d00' : 'rgba(56, 50, 43, 0.42)';
      ctx.fillText('ON', sx + r * 1.32, sy);

      // Small indicator dots
      ctx.beginPath();
      ctx.arc(sx - r * 1.05, sy, 2.5 * s, 0, Math.PI * 2);
      ctx.fillStyle = !fsm.switchOn ? '#544e46' : 'rgba(56,50,43,0.22)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(sx + r * 1.05, sy, 2.5 * s, 0, Math.PI * 2);
      ctx.fillStyle = fsm.switchOn ? '#ff4d00' : 'rgba(56,50,43,0.22)';
      ctx.fill();

      // Hover ring cue
      if (this.switchHovered) {
        ctx.beginPath();
        ctx.arc(sx, sy, r * 0.92, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 77, 0, 0.38)';
        ctx.lineWidth = 2.5 * s;
        ctx.stroke();
      }

      // Recessed circular switch well
      ctx.beginPath();
      ctx.arc(sx, sy, r * 0.78, 0, Math.PI * 2);
      const wellGrad = ctx.createLinearGradient(sx, sy - r, sx, sy + r);
      wellGrad.addColorStop(0, '#8d8980');
      wellGrad.addColorStop(1, '#ece9e1');
      ctx.fillStyle = wellGrad;
      ctx.fill();

      // Machined Hex Nut
      ctx.beginPath();
      const hexR = r * 0.6;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + Math.PI / 6;
        const px = sx + Math.cos(a) * hexR;
        const py = sy + Math.sin(a) * hexR;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      const hexGrad = ctx.createLinearGradient(sx - hexR, sy - hexR, sx + hexR, sy + hexR);
      hexGrad.addColorStop(0, '#f3f1ec');
      hexGrad.addColorStop(0.5, '#b8b4ab');
      hexGrad.addColorStop(1, '#7a7770');
      ctx.fillStyle = hexGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(40,35,30,0.35)';
      ctx.lineWidth = 1.2 * s;
      ctx.stroke();

      // Threaded chrome collar
      ctx.beginPath();
      ctx.arc(sx, sy, r * 0.38, 0, Math.PI * 2);
      ctx.fillStyle = '#33302c';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(sx, sy, r * 0.32, 0, Math.PI * 2);
      const colGrad = ctx.createRadialGradient(sx - 3 * s, sy - 3 * s, 2 * s, sx, sy, r * 0.35);
      colGrad.addColorStop(0, '#d8d5ce');
      colGrad.addColorStop(1, '#58554f');
      ctx.fillStyle = colGrad;
      ctx.fill();

      // --- 3D MACHINED TOGGLE BAT ---
      const ang = physics.switchAngle.value; // -1 (left OFF) to +1 (right ON)
      const tipX = sx + ang * r * 0.88;
      const tipY = sy - (1 - Math.abs(ang) * 0.22) * 14 * s;

      // Cast shadow of bat onto deck
      ctx.save();
      ctx.strokeStyle = 'rgba(26, 20, 14, 0.28)';
      ctx.lineWidth = 13 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx + 2 * s, sy + 6 * s);
      ctx.lineTo(tipX + 6 * s, tipY + 18 * s);
      ctx.stroke();
      ctx.restore();

      // Bat shaft (tapered machined steel/orange-accent bat)
      ctx.save();
      const dx = tipX - sx;
      const dy = tipY - sy;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const baseHalf = 5.5 * s;
      const tipHalf = 9.5 * s;

      ctx.beginPath();
      ctx.moveTo(sx + nx * baseHalf, sy + ny * baseHalf);
      ctx.lineTo(tipX + nx * tipHalf, tipY + ny * tipHalf);
      ctx.arc(tipX, tipY, tipHalf, Math.atan2(ny, nx), Math.atan2(-ny, -nx), ang < 0);
      ctx.lineTo(sx - nx * baseHalf, sy - ny * baseHalf);
      ctx.closePath();

      const batGrad = ctx.createLinearGradient(
        sx + nx * tipHalf, sy + ny * tipHalf,
        sx - nx * tipHalf, sy - ny * tipHalf
      );
      batGrad.addColorStop(0, '#ffffff');
      batGrad.addColorStop(0.28, '#d4d1c9');
      batGrad.addColorStop(0.72, '#8b877e');
      batGrad.addColorStop(1, '#5b5851');
      ctx.fillStyle = batGrad;
      ctx.fill();

      // Tactile anodized cap at tip (Teenage Engineering signal orange when ON, warm charcoal/steel when OFF)
      ctx.beginPath();
      ctx.arc(tipX, tipY, tipHalf * 0.96, 0, Math.PI * 2);
      const capGrad = ctx.createRadialGradient(
        tipX - 3 * s, tipY - 3 * s, 1 * s,
        tipX, tipY, tipHalf
      );
      if (ang > 0.15) {
        capGrad.addColorStop(0, '#ff8e5c');
        capGrad.addColorStop(0.55, '#ff4d00');
        capGrad.addColorStop(1, '#b83200');
      } else {
        capGrad.addColorStop(0, '#faf8f4');
        capGrad.addColorStop(0.55, '#cfccc4');
        capGrad.addColorStop(1, '#78746c');
      }
      ctx.fillStyle = capGrad;
      ctx.fill();

      ctx.restore();
      ctx.restore();
    }

    _drawCatPaw(ctx, g, physics, fsm) {
      const s = g.scale;
      const spanX = g.switchX - g.pawOriginX;

      // Compute paw tip world position
      const targetX = g.pawOriginX + physics.pawX.value * spanX;
      const targetY = g.pawOriginY + physics.pawY.value * spanX - (1 - physics.pawPress.value) * 10 * s;

      // Forearm emerges from left-inside of hatch cavity
      const baseX = g.hatchX + g.hatchW * 0.28;
      const baseY = g.hatchY + g.hatchH * 0.56;

      // Angle of paw arm
      const angle = Math.atan2(targetY - baseY, targetX - baseX);
      const reach = Math.hypot(targetX - baseX, targetY - baseY);
      const extend = Math.max(0, Math.min(1.4, physics.pawExtend.value));
      const spread = physics.pawSpread.value;

      ctx.save();

      // Clip so the forearm cleanly emerges out of the right side of the hatch cavity
      // while allowing the paw to reach freely anywhere outside the box (for Cursor Slap!)
      ctx.beginPath();
      ctx.rect(g.hatchX + 2 * s, -400, this.width + 800, this.height + 800);
      ctx.clip();

      // 1. Dynamic Cast Shadow of the paw onto the aluminum deck
      ctx.save();
      const lift = (1 - physics.pawPress.value) * 14 * s + 4 * s;
      ctx.translate(targetX + lift * 0.45, targetY + lift);
      ctx.rotate(angle);
      ctx.fillStyle = 'rgba(24, 18, 12, 0.24)';
      ctx.filter = `blur(${Math.round(7 * s)}px)`;
      ctx.beginPath();
      ctx.ellipse(-reach * 0.35, 0, Math.max(20 * s, reach * 0.58), 22 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 2. Draw Articulated Furry Forearm + Wrist + Paw + Toe Beans + Claws
      ctx.save();
      ctx.translate(baseX, baseY);
      ctx.rotate(angle);

      const armLen = Math.max(12 * s, reach - 12 * s);
      const wristW = 24 * s;
      const pawR = 26 * s;

      // Forearm body (plush charcoal tuxedo fur with warm cream cuff!)
      const armGrad = ctx.createLinearGradient(0, -wristW, 0, wristW);
      armGrad.addColorStop(0, '#494542');
      armGrad.addColorStop(0.42, '#34312f');
      armGrad.addColorStop(1, '#1e1c1b');

      ctx.beginPath();
      ctx.moveTo(-18 * s, -wristW * 0.92);
      ctx.quadraticCurveTo(armLen * 0.5, -wristW * 1.04, armLen, -wristW * 0.78);
      ctx.lineTo(armLen, wristW * 0.78);
      ctx.quadraticCurveTo(armLen * 0.5, wristW * 1.04, -18 * s, wristW * 0.92);
      ctx.closePath();
      ctx.fillStyle = armGrad;
      ctx.fill();

      // Soft fur tuft contour along top & bottom edges of forearm
      ctx.fillStyle = '#383432';
      for (let x = 6 * s; x < armLen - 16 * s; x += 14 * s) {
        // Top tuft
        ctx.beginPath();
        ctx.moveTo(x, -wristW * 0.85);
        ctx.lineTo(x + 7 * s, -wristW * 1.08);
        ctx.lineTo(x + 12 * s, -wristW * 0.82);
        ctx.fill();
        // Bottom tuft
        ctx.beginPath();
        ctx.moveTo(x + 4 * s, wristW * 0.85);
        ctx.lineTo(x + 11 * s, wristW * 1.07);
        ctx.lineTo(x + 16 * s, wristW * 0.82);
        ctx.fill();
      }

      // White/Cream "Tuxedo Mitt" Paw Base
      ctx.save();
      ctx.translate(armLen, 0);

      // Soft curved fur transition from charcoal arm to cream mitt
      const mittGrad = ctx.createRadialGradient(6 * s, -4 * s, 4 * s, 4 * s, 0, pawR * 1.35);
      mittGrad.addColorStop(0, '#fffdf9');
      mittGrad.addColorStop(0.65, '#f0eae0');
      mittGrad.addColorStop(1, '#cfc6b8');

      ctx.beginPath();
      ctx.ellipse(2 * s, 0, pawR * 0.95, pawR * 0.88, 0, 0, Math.PI * 2);
      ctx.fillStyle = mittGrad;
      ctx.fill();

      // 4 Articulated Fluffy Toes (splay slightly when angry/slapping!)
      const toeAngles = [-0.58, -0.2, 0.2, 0.58];
      const toeDists = [0.84, 0.98, 0.98, 0.84];

      toeAngles.forEach((baseA, idx) => {
        const a = baseA * (1 + spread * 0.28);
        const d = pawR * toeDists[idx];
        const tx = Math.cos(a) * d;
        const ty = Math.sin(a) * d;

        // Retractable Claws (glint out when irritated, hesitating, or slapping!)
        const clawOut = Math.max(0, (fsm.irritation - 0.35) * 0.8 + spread * 0.75);
        if (clawOut > 0.15) {
          ctx.save();
          ctx.translate(tx + Math.cos(a) * 8 * s, ty + Math.sin(a) * 8 * s);
          ctx.rotate(a);
          ctx.beginPath();
          ctx.moveTo(0, -1.8 * s);
          ctx.quadraticCurveTo(7 * s * clawOut, -2.2 * s, 10.5 * s * clawOut, 0.8 * s);
          ctx.quadraticCurveTo(5 * s * clawOut, 1.8 * s, 0, 1.8 * s);
          ctx.closePath();
          ctx.fillStyle = '#f5f2eb';
          ctx.fill();
          ctx.strokeStyle = 'rgba(80,70,60,0.45)';
          ctx.lineWidth = 0.8 * s;
          ctx.stroke();
          ctx.restore();
        }

        // Fluffy toe contour
        ctx.beginPath();
        ctx.ellipse(tx, ty, 10.5 * s, 7.8 * s, a, 0, Math.PI * 2);
        ctx.fillStyle = mittGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(130, 118, 104, 0.35)';
        ctx.lineWidth = 1.2 * s;
        ctx.stroke();

        // Pink/Dusty-Rose Toe Bean!
        ctx.beginPath();
        ctx.ellipse(tx + Math.cos(a) * 1.5 * s, ty + Math.sin(a) * 1.5 * s, 5.2 * s, 4.0 * s, a, 0, Math.PI * 2);
        ctx.fillStyle = '#e89ba8';
        ctx.fill();
        // Tiny bean highlight
        ctx.beginPath();
        ctx.arc(tx - 1.2 * s, ty - 1.2 * s, 1.5 * s, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fill();
      });

      // Central Metacarpal Paw Pad (heart-ish bean)
      ctx.beginPath();
      ctx.ellipse(-1 * s, 0, 9.5 * s, 11 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#e08d9b';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-3 * s, -2.5 * s, 3 * s, 2.2 * s, -0.3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fill();

      ctx.restore();
      ctx.restore();
      ctx.restore();
    }

    _drawHatchLid(ctx, g, physics) {
      const s = g.scale;
      const x = g.hatchX;
      const y = g.hatchY;
      const w = g.hatchW;
      const h = g.hatchH;

      // Hatch hinges on the LEFT edge (x) and swings open leftward!
      // open = 0 -> closed flat covering [x, x+w]
      // open = 1 -> swung ~108 deg open to the left
      const open = Math.max(0, Math.min(1.2, physics.hatch.value));
      const rad = open * Math.PI * 0.62; // 0 to ~111 deg
      const cosA = Math.cos(rad);
      const sinA = Math.sin(rad);

      // Apparent projected width along X (flips negative past 90 deg!)
      const projW = w * cosA;
      // Slight perspective lift upward as lid rises
      const liftY = sinA * 22 * s;

      // Cast shadow of open lid onto chassis
      if (open > 0.02) {
        ctx.save();
        ctx.fillStyle = `rgba(26, 20, 14, ${(0.22 * Math.min(1, open)).toFixed(2)})`;
        ctx.filter = `blur(${Math.round(8 * s)}px)`;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + projW - sinA * 18 * s, y + 10 * s);
        ctx.lineTo(x + projW - sinA * 18 * s, y + h + 12 * s);
        ctx.lineTo(x, y + h);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Draw lid quad (hinged at x)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + projW, y - liftY);
      ctx.lineTo(x + projW, y + h - liftY);
      ctx.lineTo(x, y + h);
      ctx.closePath();

      // Lighting changes realistically with angle!
      const isUnderside = cosA < 0;
      const lidGrad = ctx.createLinearGradient(x, y, x + projW, y);
      if (!isUnderside) {
        const bright = Math.round(215 + sinA * 28);
        lidGrad.addColorStop(0, `rgb(${bright - 12}, ${bright - 16}, ${bright - 24})`);
        lidGrad.addColorStop(0.5, `rgb(${bright}, ${bright - 4}, ${bright - 12})`);
        lidGrad.addColorStop(1, `rgb(${bright - 22}, ${bright - 25}, ${bright - 32})`);
      } else {
        // Matte dark anodized underside when flipped past 90 deg
        lidGrad.addColorStop(0, '#5a5750');
        lidGrad.addColorStop(1, '#3d3a35');
      }
      ctx.fillStyle = lidGrad;
      ctx.fill();

      // Brushed metal texture overlay on top face
      if (!isUnderside) {
        ctx.save();
        ctx.clip();
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = this.aluminumPattern;
        ctx.fillRect(x - w, y - 40 * s, w * 2, h + 60 * s);
        ctx.restore();
      }

      // Crisp chamfered lid border
      ctx.strokeStyle = isUnderside ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.4 * s;
      ctx.stroke();

      // Subtle tactile grip notch on the opening edge when closed/mostly closed
      if (!isUnderside && cosA > 0.25) {
        ctx.fillStyle = 'rgba(58, 52, 44, 0.28)';
        const notchX = x + projW - 14 * s * cosA;
        this._roundRect(ctx, notchX, y + h * 0.5 - 16 * s - liftY * 0.9, 4 * s * cosA, 32 * s, 2 * s);
        ctx.fill();
      }

      // Stainless Steel Piano Hinge Knuckles along the left seam
      ctx.fillStyle = '#9a968d';
      const knuckleCount = 5;
      const kGap = h / knuckleCount;
      for (let i = 0; i < knuckleCount; i++) {
        const ky = y + i * kGap + 4 * s;
        this._roundRect(ctx, x - 3.5 * s, ky, 7 * s, kGap - 8 * s, 2.5 * s);
        ctx.fill();
        ctx.strokeStyle = 'rgba(40,35,30,0.35)';
        ctx.lineWidth = 0.8 * s;
        ctx.stroke();
      }

      ctx.restore();
    }

    _drawSlapFX(ctx, fsm) {
      if (!fsm.fxEvents.length) return;
      const s = this.geo.scale;

      for (const fx of fsm.fxEvents) {
        if (fx.type !== 'slap') continue;
        const t = fx.age / fx.duration; // 0 -> 1

        ctx.save();
        ctx.translate(fx.x, fx.y);

        // Translucent Paw Print Smudge on the glass that slowly fades
        const printAlpha = Math.max(0, 1 - t) * 0.36;
        ctx.save();
        ctx.rotate(fx.angle);
        ctx.fillStyle = `rgba(232, 138, 154, ${printAlpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(0, 6 * s, 11 * s, 9 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        const beans = [
          [-12, -6], [-4, -12], [5, -12], [12, -5]
        ];
        beans.forEach(([bx, by]) => {
          ctx.beginPath();
          ctx.ellipse(bx * s, by * s, 4.5 * s, 5.5 * s, 0, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();

        ctx.restore();
      }
    }

    _roundRect(ctx, x, y, w, h, r) {
      const rr = Math.min(r, w * 0.5, h * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + w, y, x + w, y + h, rr);
      ctx.arcTo(x + w, y + h, x, y + h, rr);
      ctx.arcTo(x, y + h, x, y, rr);
      ctx.arcTo(x, y, x + w, y, rr);
      ctx.closePath();
    }
  }

  global.CatRenderer = CatRenderer;
})(window);
