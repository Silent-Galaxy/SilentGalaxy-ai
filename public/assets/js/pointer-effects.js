(() => {
  'use strict';

  const GLOW_SELECTOR = '.card, .kpi-box, .connect-card, .stage-row, .stage-item, .roadmap-box, .font-card, .live-status-item, .link-builder, .showcase-bar';
  const RIPPLE_SELECTOR = '.btn, .pill-btn, .connect-card, .btn-reaction, .font-card, .btn-skills-more, .btn-expand-resources, .chip-suggest, .sg-scroll-fab, .m3-clock-card, .m3-cal-card';
  const PROXIMITY_PX = 140;

  const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
  const canAnimate = () => !reduceMotionQuery.matches;
  const hasFinePointer = () => !reduceMotionQuery.matches && finePointerQuery.matches;

  let auraElement = null, pointerX = -999, pointerY = -999, auraX = 0, auraY = 0;
  let pointerInside = false, pointerMoved = false, targetsDirty = true, frameId = 0;
  let glowTargets = [], activeGlowTargets = new Set();

  const ensureAura = () => {
    if (auraElement || !hasFinePointer()) return auraElement;
    auraElement = document.createElement('div');
    auraElement.id = 'sgCursorAura';
    auraElement.setAttribute('aria-hidden', 'true');
    document.body.prepend(auraElement);
    return auraElement;
  };

  const clearGlowProps = (element) => {
    element.style.setProperty('--glow-opacity', '0');
    element.style.removeProperty('--ix');
    element.style.removeProperty('--iy');
  };

  const resetActiveGlows = () => { activeGlowTargets.forEach(clearGlowProps); activeGlowTargets.clear(); };

  const updateProximityGlows = () => {
    if (targetsDirty) { glowTargets = Array.from(document.querySelectorAll(GLOW_SELECTOR)); targetsDirty = false; }
    if (!pointerInside || !hasFinePointer()) return resetActiveGlows();

    const viewHeight = window.innerHeight;
    const pendingWrites = [];
    const nextActive = new Set();

    for (const element of glowTargets) {
      const rect = element.getBoundingClientRect();
      if (!rect.width || !rect.height || rect.bottom < -PROXIMITY_PX || rect.top > viewHeight + PROXIMITY_PX) continue;
      const dx = pointerX < rect.left ? rect.left - pointerX : pointerX > rect.right ? pointerX - rect.right : 0;
      const dy = pointerY < rect.top ? rect.top - pointerY : pointerY > rect.bottom ? pointerY - rect.bottom : 0;
      const distance = Math.hypot(dx, dy);
      if (distance >= PROXIMITY_PX) continue;
      const hasParallax = distance === 0 && (element.classList.contains('project-card') || element.classList.contains('connect-card'));
      pendingWrites.push({
        element,
        opacity: distance === 0 ? '1' : (1 - distance / PROXIMITY_PX).toFixed(3),
        mx: `${(pointerX - rect.left).toFixed(1)}px`,
        my: `${(pointerY - rect.top).toFixed(1)}px`,
        ix: hasParallax ? `${(((pointerX - rect.left) / rect.width - 0.5) * 8).toFixed(1)}px` : null,
        iy: hasParallax ? `${(((pointerY - rect.top) / rect.height - 0.5) * 8).toFixed(1)}px` : null,
      });
      nextActive.add(element);
    }

    activeGlowTargets.forEach((element) => { if (!nextActive.has(element)) clearGlowProps(element); });
    for (const item of pendingWrites) {
      item.element.style.setProperty('--glow-opacity', item.opacity);
      item.element.style.setProperty('--mx', item.mx);
      item.element.style.setProperty('--my', item.my);
      if (item.ix !== null) { item.element.style.setProperty('--ix', item.ix); item.element.style.setProperty('--iy', item.iy); }
      else { item.element.style.removeProperty('--ix'); item.element.style.removeProperty('--iy'); }
    }
    activeGlowTargets = nextActive;
  };

  const renderFrame = () => {
    frameId = 0;
    if (pointerMoved) { pointerMoved = false; updateProximityGlows(); }
    if (auraElement && pointerInside && hasFinePointer()) {
      auraX += (pointerX - auraX) * 0.16;
      auraY += (pointerY - auraY) * 0.16;
      auraElement.style.transform = `translate3d(${auraX.toFixed(1)}px, ${auraY.toFixed(1)}px, 0)`;
      if (Math.hypot(pointerX - auraX, pointerY - auraY) > 0.6) scheduleFrame();
    }
  };
  const scheduleFrame = () => { if (!frameId) frameId = requestAnimationFrame(renderFrame); };

  document.addEventListener('pointermove', (event) => {
    if (!hasFinePointer() || (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen')) return;
    const aura = ensureAura();
    if (!pointerInside) { auraX = event.clientX; auraY = event.clientY; if (aura) aura.style.opacity = '1'; }
    pointerInside = true;
    pointerX = event.clientX;
    pointerY = event.clientY;
    pointerMoved = true;
    scheduleFrame();
  }, { passive: true });

  const hideAura = () => {
    pointerInside = false;
    pointerMoved = false;
    if (auraElement) auraElement.style.opacity = '0';
    resetActiveGlows();
  };
  document.addEventListener('mouseleave', hideAura);
  window.addEventListener('blur', hideAura);
  window.addEventListener('scroll', () => { if (pointerInside) { pointerMoved = true; scheduleFrame(); } }, { passive: true });
  window.addEventListener('resize', () => { targetsDirty = true; }, { passive: true });
  reduceMotionQuery.addEventListener?.('change', () => { if (reduceMotionQuery.matches) hideAura(); });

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
    const localX = event.clientX - rect.left;
    const localY = event.clientY - rect.top;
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
    node instanceof Element && (node.classList.contains('sg-ripple') || node.id === 'sgCursorAura' || node.id === 'sgDimmer');
  if ('MutationObserver' in window) {
    new MutationObserver((mutations) => {
      if (mutations.some((m) => [...m.addedNodes, ...m.removedNodes].some((node) => !isInternalNode(node)))) targetsDirty = true;
    }).observe(document.body, { childList: true, subtree: true });
  }

  window.SG_POINTER = { markDirty: () => { targetsDirty = true; } };
})();