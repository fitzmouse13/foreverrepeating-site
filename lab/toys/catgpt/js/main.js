/**
 * CATGPT Mk.II — Main Application Loop & Input Controller
 */
(function () {
  'use strict';

  const canvas = document.getElementById('catgpt-canvas');
  const promptHint = document.getElementById('prompt-hint');
  const muteBtn = document.getElementById('btn-mute');
  const srAnnouncer = document.getElementById('sr-announcer');

  const audio = new window.CatAudio();
  const physics = new window.PhysicsEngine();
  const renderer = new window.CatRenderer(canvas);

  const reducedMotionMQ = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };

  const pointer = {
    valid: false,
    type: 'mouse',
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    lastT: 0
  };

  let systemCursorVisible = true;
  function setSystemCursor(visible) {
    systemCursorVisible = !!visible;
    if (!systemCursorVisible) {
      canvas.style.cursor = 'none';
    } else {
      canvas.style.cursor = renderer.switchHovered ? 'pointer' : 'default';
    }
  }

  const fx = new window.CatFX({
    audio,
    pointer,
    setSystemCursor,
    reducedMotion: reducedMotionMQ.matches
  });
  fx.setGeometry(renderer.geo, renderer.width, renderer.height);

  if (reducedMotionMQ && reducedMotionMQ.addEventListener) {
    reducedMotionMQ.addEventListener('change', (e) => fx.setReducedMotion(e.matches));
  }

  const fsm = new window.CatMachineFSM(physics, audio, fx, (eventName, payload) => {
    if (eventName === 'switch_on') {
      promptHint.classList.add('hidden');
    } else if (eventName === 'defeat') {
      srAnnouncer.textContent = `Defeats: ${payload.defeats}. Status: ${payload.status}.`;
    } else if (eventName === 'robbed') {
      srAnnouncer.textContent = 'Sabotaged? You turned the switch off before the cat could.';
    }
  });

  // Expose lightweight debug hook for inspection/testing without polluting UI
  window.__CATGPT__ = { audio, physics, fx, fsm, renderer };

  // ---------------------------------------------------------
  // POINTER & TOUCH INTERACTION
  // ---------------------------------------------------------

  function updatePointer(clientX, clientY, pointerType) {
    const pt = renderer.clientToCanvas(clientX, clientY);
    const isTouch = pointerType === 'touch';
    const now = performance.now();
    if (pointer.valid && pointer.lastT > 0) {
      const dt = Math.max(0.004, (now - pointer.lastT) / 1000);
      pointer.vx = (pt.x - pointer.x) / dt;
      pointer.vy = (pt.y - pointer.y) / dt;
    }
    pointer.valid = true;
    pointer.type = pointerType || pointer.type || 'mouse';
    pointer.x = pt.x;
    pointer.y = pt.y;
    pointer.lastT = now;

    const norm = renderer.screenToPawNorm(pt.x, pt.y);
    fsm.setPointer(true, norm.x, norm.y, pt.x, pt.y, pointer.type);

    const overSwitch = renderer.hitTestSwitch(pt.x, pt.y, isTouch);
    renderer.switchHovered = !isTouch && overSwitch;

    if (systemCursorVisible) {
      canvas.style.cursor = overSwitch ? 'pointer' : 'default';
    }
    return pt;
  }

  // Unlock iPadOS / iOS WebKit Web Audio on earliest touchstart gesture
  canvas.addEventListener('touchstart', () => {
    audio.unlock();
  }, { passive: true });

  canvas.addEventListener('pointermove', (e) => {
    updatePointer(e.clientX, e.clientY, e.pointerType);
  });

  canvas.addEventListener('pointerleave', () => {
    pointer.valid = false;
    renderer.switchHovered = false;
    fsm.setPointer(false, 1.0, 0.0, 0, 0, pointer.type);
    if (systemCursorVisible) canvas.style.cursor = 'default';
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    audio.unlock();
    const isTouch = e.pointerType === 'touch';
    const pt = updatePointer(e.clientX, e.clientY, e.pointerType);

    if (renderer.hitTestSwitch(pt.x, pt.y, isTouch)) {
      fsm.userToggleSwitch();
    } else if (renderer.hitTestBox(pt.x, pt.y)) {
      fsm.userKnockCabinet();
    }
  });

  // ---------------------------------------------------------
  // KEYBOARD & MUTE CONTROLS
  // ---------------------------------------------------------

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const activeEl = document.activeElement;
    const focusedLink =
      (e.target && e.target.closest && e.target.closest('a[href]')) ||
      (activeEl && activeEl.closest && activeEl.closest('a[href]'));
    if (focusedLink && (e.code === 'Enter' || e.code === 'Space' || e.code.startsWith('Arrow'))) {
      return;
    }
    if (e.code === 'Space' || e.code === 'Enter') {
      if (activeEl === muteBtn || (e.target && e.target.closest && e.target.closest('button'))) return;
      e.preventDefault();
      audio.unlock();
      fsm.userToggleSwitch();
    } else if (e.key === 'm' || e.key === 'M') {
      toggleMute();
    }
  });

  function toggleMute() {
    audio.unlock();
    const nextMuted = !audio.muted;
    audio.setMuted(nextMuted);
    muteBtn.classList.toggle('muted', nextMuted);
    muteBtn.setAttribute('aria-pressed', String(nextMuted));
  }

  muteBtn.addEventListener('click', toggleMute);

  // ---------------------------------------------------------
  // RESIZE & 60FPS ANIMATION LOOP
  // ---------------------------------------------------------

  function handleViewportResize() {
    renderer.resize();
    fx.setGeometry(renderer.geo, renderer.width, renderer.height);
  }

  window.addEventListener('resize', handleViewportResize);
  window.addEventListener('orientationchange', handleViewportResize);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', handleViewportResize);
    window.visualViewport.addEventListener('scroll', handleViewportResize);
  }

  let lastTime = performance.now();

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    fsm.update(dt);
    physics.step(dt, {
      irritation: fsm.irritation,
      purring: fsm.purring
    });
    fx.update(dt, fsm.purring ? 1 : 0);

    // Couple live enclosure acoustics & continuous servo motor to physical motion
    audio.setOpenness(physics.hatch.value);
    const motionEnergy = Math.min(
      1,
      (Math.abs(physics.hatch.velocity) * 0.22) +
      (Math.abs(physics.pawX.velocity) * 0.16) +
      (Math.abs(physics.pawExtend.velocity) * 0.18)
    );
    audio.setServo(motionEnergy, 190 + motionEnergy * 185 + fsm.irritation * 55);

    renderer.render(physics, fsm, fx);

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();
