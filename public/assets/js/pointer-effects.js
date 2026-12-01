(() => {
  'use strict';

  const GLOW_SELECTOR = '.card, .kpi-box, .connect-card, .stage-row, .stage-item, .roadmap-box, .font-card, .live-status-item, .link-builder, .showcase-bar, .m3-time-dock, .m3-clock-card, .m3-cal-card, .m3-market-dock, .m3-market-card, .m3-metal-box, .m3-crypto-tile, .m3-ticker-bar';
  const RIPPLE_SELECTOR = '.btn, .pill-btn, .connect-card, .btn-reaction, .font-card, .btn-skills-more, .btn-expand-resources, .chip-suggest, .sg-scroll-fab, .m3-clock-card, .m3-cal-card, .m3-market-src-chip, .m3-ticker-chip, .m3-mini-chart-btn';
  const PROXIMITY_PX = 140;
  const IDLE_DELAY_MS = 2200;
  const AMBIENT_FRAME_MS = 32;

  const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
  const getMotionPrefs = () => {
    const p = window.SG_DISPLAY?.getPrefs?.();
    if (p) return { level: p.motionLevel || 'full', mode: p.ambientMode || 'orbit', speed: Number(p.ambientSpeed) || 1 };
    const ds = document.documentElement.dataset;
    return { level: ds.motion || 'full', mode: ds.ambient || 'orbit', speed: 1 };
  };
  const canAnimate = () => !reduceMotionQuery.matches && getMotionPrefs().level !== 'off';
  const hasFinePointer = () => !reduceMotionQuery.matches && finePointerQuery.matches;

  let auraElement = null, frameElement = null;
  let pointerX = -999, pointerY = -999, auraX = window.innerWidth * 0.5, auraY = window.innerHeight * 0.22;
  let pointerInside = false, lastPointerAt = 0, targetsDirty = true, boxesDirty = true;
  let frameId = 0, lastFrameAt = 0, lastAmbientDrawAt = 0, phase = 0;
  let randX = auraX, randY = auraY, randTargetX = auraX, randTargetY = auraY, nextRandAt = 0;
  let glowTargets = [], cachedBoxes = [], activeGlowTargets = new Set();

  const ensureAmbientNodes = () => {
    if (!auraElement) {
      auraElement = document.createElement('div');
      auraElement.id = 'sgCursorAura';
      auraElement.setAttribute('aria-hidden', 'true');
      document.body.prepend(auraElement);
    }
    if (!frameElement) {
      frameElement = document.createElement('div');
      frameElement.id = 'sgAmbientFrame';
      frameElement.setAttribute('aria-hidden', 'true');
      document.body.prepend(frameElement);
    }
  };

  const clearGlowProps = (el) => {
    el.style.setProperty('--glow-opacity', '0');
    el.style.removeProperty('--ix');
    el.style.removeProperty('--iy');
  };
  const resetActiveGlows = () => { activeGlowTargets.forEach(clearGlowProps); activeGlowTargets.clear(); };
  const hideAmbientNodes = () => {
    if (auraElement) auraElement.style.opacity = '0';
    if (frameElement) frameElement.style.setProperty('--amb-frame-opacity', '0');
    resetActiveGlows();
  };

  const syncBoxCache = () => {
    if (targetsDirty) { glowTargets = Array.from(document.querySelectorAll(GLOW_SELECTOR)); targetsDirty = false; boxesDirty = true; }
    if (!boxesDirty) return;
    boxesDirty = false;
    const vh = window.innerHeight;
    cachedBoxes = [];
    for (const el of glowTargets) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || r.bottom < -PROXIMITY_PX - 40 || r.top > vh + PROXIMITY_PX + 40) continue;
      cachedBoxes.push({ el, left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height, hasParallax: el.classList.contains('project-card') || el.classList.contains('connect-card') });
    }
  };

  const updateProximityGlows = (px, py, allowParallax, radiusBoost = 1, glowScale = 1) => {
    syncBoxCache();
    const radius = PROXIMITY_PX * radiusBoost;
    const nextActive = new Set();
    for (const b of cachedBoxes) {
      const dx = px < b.left ? b.left - px : px > b.right ? px - b.right : 0;
      const dy = py < b.top ? b.top - py : py > b.bottom ? py - b.bottom : 0;
      const dist = Math.hypot(dx, dy);
      if (dist >= radius) continue;
      const op = (dist === 0 ? 1 : 1 - dist / radius) * glowScale;
      b.el.style.setProperty('--glow-opacity', op.toFixed(3));
      b.el.style.setProperty('--mx', `${(px - b.left).toFixed(1)}px`);
      b.el.style.setProperty('--my', `${(py - b.top).toFixed(1)}px`);
      if (allowParallax && dist === 0 && b.hasParallax) {
        b.el.style.setProperty('--ix', `${(((px - b.left) / b.width - 0.5) * 8).toFixed(1)}px`);
        b.el.style.setProperty('--iy', `${(((py - b.top) / b.height - 0.5) * 8).toFixed(1)}px`);
      } else {
        b.el.style.removeProperty('--ix');
        b.el.style.removeProperty('--iy');
      }
      nextActive.add(b.el);
    }
    activeGlowTargets.forEach((el) => { if (!nextActive.has(el)) clearGlowProps(el); });
    activeGlowTargets = nextActive;
  };

  const computeAmbientTarget = (mode, nowMs, dtSec, speed, w, h) => {
    if (mode === 'breathe') {
      const wave = 0.5 + 0.5 * Math.sin(phase * 1.25);
      return {
        tx: w * 0.5 + Math.sin(phase * 0.28) * w * 0.14,
        ty: h * 0.44 + Math.cos(phase * 0.22) * h * 0.12,
        scale: 0.72 + wave * 0.56,
        auraOpacity: 0.36 + wave * 0.64,
        frameOpacity: 0.22 + wave * 0.68,
        radiusBoost: 0.92 + wave * 0.32,
        glowScale: 0.55 + wave * 0.45,
      };
    }
    if (mode === 'wave') {
      return {
        tx: w * 0.5 + Math.sin(phase * 0.85) * w * 0.43,
        ty: h * 0.48 + Math.sin(phase * 1.7 + 0.6) * h * 0.34,
        scale: 0.94 + 0.12 * Math.cos(phase * 1.7),
        auraOpacity: 0.92,
        frameOpacity: 0.82,
        radiusBoost: 1.06,
        glowScale: 0.88,
      };
    }
    if (mode === 'random') {
      if (nowMs >= nextRandAt || Math.hypot(randTargetX - randX, randTargetY - randY) < 28) {
        const pick = cachedBoxes.length && Math.random() < 0.65 ? cachedBoxes[Math.floor(Math.random() * cachedBoxes.length)] : null;
        randTargetX = pick ? pick.left + Math.random() * pick.width : w * (0.08 + Math.random() * 0.84);
        randTargetY = pick ? pick.top + Math.random() * pick.height : h * (0.08 + Math.random() * 0.84);
        nextRandAt = nowMs + 2500 / Math.max(0.4, speed);
      }
      const ease = 1 - Math.exp(-dtSec * 1.9 * speed);
      randX += (randTargetX - randX) * ease;
      randY += (randTargetY - randY) * ease;
      return { tx: randX, ty: randY, scale: 1, auraOpacity: 0.92, frameOpacity: 0.78, radiusBoost: 1.08, glowScale: 0.88 };
    }
    return {
      tx: w * 0.5 + Math.cos(phase * 0.72) * w * 0.44,
      ty: h * 0.5 + Math.sin(phase * 0.72) * h * 0.41,
      scale: 1 + 0.08 * Math.sin(phase * 1.4),
      auraOpacity: 0.95,
      frameOpacity: 0.88,
      radiusBoost: 1.08,
      glowScale: 0.88,
    };
  };

  const updateLivePreviewOrb = (tx, ty, w, h, scale, opacity, isOff) => {
    const orb = document.getElementById('motionLiveOrb');
    const box = document.getElementById('motionLiveBox');
    if (!orb || !box || !box.offsetWidth) return;
    if (isOff) { orb.style.opacity = '0'; return; }
    const ox = Math.max(12, Math.min(box.clientWidth - 12, (tx / w) * box.clientWidth));
    const oy = Math.max(12, Math.min(box.clientHeight - 12, (ty / h) * box.clientHeight));
    orb.style.opacity = String(opacity);
    orb.style.transform = `translate3d(${ox.toFixed(1)}px, ${oy.toFixed(1)}px, 0) scale(${scale.toFixed(2)})`;
  };

  const renderFrame = (nowMs) => {
    frameId = 0;
    const prefs = getMotionPrefs();
    const dlg = document.getElementById('displayDialog');
    const previewOpen = Boolean(dlg?.open && document.getElementById('dlg-motion')?.classList.contains('active'));
    if (document.hidden || reduceMotionQuery.matches || prefs.level !== 'full') {
      lastFrameAt = 0;
      updateLivePreviewOrb(0, 0, 1, 1, 1, 0, true);
      return hideAmbientNodes();
    }

    const cursorActive = !previewOpen && pointerInside && hasFinePointer() && (nowMs - lastPointerAt < IDLE_DELAY_MS || prefs.mode === 'off');
    if (!cursorActive && prefs.mode === 'off') {
      lastFrameAt = 0;
      updateLivePreviewOrb(0, 0, 1, 1, 1, 0, true);
      return hideAmbientNodes();
    }

    if (!cursorActive && !previewOpen && nowMs - lastAmbientDrawAt < AMBIENT_FRAME_MS) {
      frameId = requestAnimationFrame(renderFrame);
      return;
    }

    const dtSec = lastFrameAt ? Math.min(0.08, (nowMs - lastFrameAt) / 1000) : 0.016;
    lastFrameAt = nowMs;
    if (!cursorActive) lastAmbientDrawAt = nowMs;

    ensureAmbientNodes();
    const w = Math.max(320, window.innerWidth), h = Math.max(240, window.innerHeight);

    let tx = pointerX, ty = pointerY, scale = 1, auraOp = 1, frameOp = 0, radiusBoost = 1, glowScale = 1;
    if (!cursorActive) {
      phase += dtSec * prefs.speed;
      const amb = computeAmbientTarget(prefs.mode, nowMs, dtSec, prefs.speed, w, h);
      tx = amb.tx; ty = amb.ty; scale = amb.scale; auraOp = amb.auraOpacity;
      frameOp = amb.frameOpacity; radiusBoost = amb.radiusBoost; glowScale = amb.glowScale;
      if (previewOpen) updateLivePreviewOrb(tx, ty, w, h, scale, auraOp, false);
    }

    const lerp = cursorActive ? 0.2 : Math.min(0.14, 1 - Math.exp(-dtSec * 4.5));
    auraX += (tx - auraX) * lerp;
    auraY += (ty - auraY) * lerp;

    auraElement.style.opacity = String(auraOp);
    auraElement.style.transform = `translate3d(${auraX.toFixed(1)}px, ${auraY.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
    frameElement.style.setProperty('--amb-x', `${auraX.toFixed(1)}px`);
    frameElement.style.setProperty('--amb-y', `${auraY.toFixed(1)}px`);
    frameElement.style.setProperty('--amb-frame-opacity', frameOp.toFixed(3));
    updateProximityGlows(auraX, auraY, cursorActive, radiusBoost, glowScale);

    if (!cursorActive || Math.hypot(tx - auraX, ty - auraY) > 0.6 || nowMs - lastPointerAt < IDLE_DELAY_MS + 80) {
      frameId = requestAnimationFrame(renderFrame);
    } else {
      lastFrameAt = 0;
    }
  };

  const ensureLoop = () => {
    if (frameId || document.hidden) return;
    const prefs = getMotionPrefs();
    if (reduceMotionQuery.matches || prefs.level !== 'full') {
      updateLivePreviewOrb(0, 0, 1, 1, 1, 0, true);
      return hideAmbientNodes();
    }
    if ((pointerInside && hasFinePointer()) || prefs.mode !== 'off') frameId = requestAnimationFrame(renderFrame);
  };

  document.addEventListener('pointermove', (event) => {
    if (!hasFinePointer() || (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen')) return;
    if (!pointerInside) { auraX = event.clientX; auraY = event.clientY; }
    pointerInside = true;
    pointerX = event.clientX;
    pointerY = event.clientY;
    lastPointerAt = performance.now();
    ensureLoop();
  }, { passive: true });

  const onPointerExit = () => { pointerInside = false; ensureLoop(); };
  document.addEventListener('mouseleave', onPointerExit);
  window.addEventListener('blur', onPointerExit);
  window.addEventListener('scroll', () => { boxesDirty = true; ensureLoop(); }, { passive: true });
  window.addEventListener('resize', () => { targetsDirty = true; boxesDirty = true; ensureLoop(); }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (frameId) { cancelAnimationFrame(frameId); frameId = 0; } lastFrameAt = 0; }
    else { boxesDirty = true; ensureLoop(); }
  });
  window.addEventListener('sg-prefs-change', () => {
    lastFrameAt = 0;
    const prefs = getMotionPrefs();
    if (reduceMotionQuery.matches || prefs.level !== 'full') hideAmbientNodes();
    else ensureLoop();
  });
  reduceMotionQuery.addEventListener?.('change', () => {
    if (reduceMotionQuery.matches) hideAmbientNodes();
    else ensureLoop();
  });

  document.addEventListener('pointerdown', (event) => {
    if (!canAnimate() || (event.button !== undefined && event.button !== 0) || !(event.target instanceof Element)) return;
    const reactionBtn = event.target.closest('.btn-reaction');
    if (reactionBtn) {
      reactionBtn.classList.remove('popping');
      requestAnimationFrame(() => reactionBtn.classList.add('popping'));
      setTimeout(() => reactionBtn.classList.remove('popping'), 450);
    }
    const host = event.target.closest(RIPPLE_SELECTOR);
    if (!host || host.disabled || host.getAttribute('aria-disabled') === 'true') return;
    host.classList.add('sg-ripple-host');
    const rect = host.getBoundingClientRect();
    const localX = event.clientX - rect.left, localY = event.clientY - rect.top;
    const size = Math.ceil(Math.hypot(Math.max(localX, rect.width - localX), Math.max(localY, rect.height - localY)) * 2);
    const ripple = document.createElement('span');
    ripple.className = 'sg-ripple';
    Object.assign(ripple.style, { width: `${size}px`, height: `${size}px`, left: `${localX - size / 2}px`, top: `${localY - size / 2}px` });
    host.appendChild(ripple);
    const cleanup = () => ripple.remove();
    ripple.addEventListener('animationend', cleanup, { once: true });
    setTimeout(cleanup, 650);
  }, { passive: true });

  const isInternalNode = (node) =>
    node instanceof Element && (node.classList.contains('sg-ripple') || node.id === 'sgCursorAura' || node.id === 'sgAmbientFrame' || node.id === 'sgDimmer');
  if ('MutationObserver' in window) {
    new MutationObserver((mutations) => {
      if (mutations.some((m) => [...m.addedNodes, ...m.removedNodes].some((node) => !isInternalNode(node)))) { targetsDirty = true; boxesDirty = true; }
    }).observe(document.body, { childList: true, subtree: true });
  }

  window.SG_POINTER = { markDirty: () => { targetsDirty = true; boxesDirty = true; } };
  ensureLoop();
})();