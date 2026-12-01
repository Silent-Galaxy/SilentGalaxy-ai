(() => {
  'use strict';

  const REVEAL_SELECTOR = '.hero, .section-head, .project-card, .resource-card, .connect-shell, .connect-card, .auth-card, .admin-project, .m3-market-card';
  const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const canAnimate = () => !reduceMotionQuery.matches;
  const topbar = document.querySelector('.topbar');

  const RING_CIRCUMFERENCE = 119.38;
  let progressFill = null;
  if (topbar) {
    const progressBar = document.createElement('div');
    progressBar.className = 'sg-scroll-progress';
    progressBar.setAttribute('aria-hidden', 'true');
    progressFill = document.createElement('div');
    progressFill.className = 'sg-scroll-progress-fill';
    progressBar.appendChild(progressFill);
    topbar.appendChild(progressBar);
  }

  let scrollFab = null;
  let fabRingCircle = null;
  if (document.body && !document.body.classList.contains('auth-page')) {
    scrollFab = document.createElement('button');
    scrollFab.type = 'button';
    scrollFab.id = 'sgScrollTopFab';
    scrollFab.className = 'sg-scroll-fab';
    scrollFab.setAttribute('aria-label', 'بازگشت به بالا');
    scrollFab.title = 'بازگشت به بالا';
    scrollFab.innerHTML = `<svg class="sg-scroll-fab-ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19" stroke-dasharray="${RING_CIRCUMFERENCE}" stroke-dashoffset="${RING_CIRCUMFERENCE}"></circle></svg><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 5.5 5.5 12l1.42 1.41L11 9.33V19h2V9.33l4.08 4.08L18.5 12z"/></svg>`;
    fabRingCircle = scrollFab.querySelector('.sg-scroll-fab-ring circle');
    scrollFab.addEventListener('click', () => window.scrollTo({ top: 0, behavior: canAnimate() ? 'smooth' : 'auto' }));
    document.body.appendChild(scrollFab);
  }

  let scrollFrameId = 0;
  const syncScrollUi = () => {
    scrollFrameId = 0;
    const scrollTop = window.scrollY;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, scrollTop / maxScroll)) : 0;
    if (topbar) topbar.classList.toggle('scrolled', scrollTop > 12);
    if (progressFill) progressFill.style.setProperty('--scroll-progress', ratio.toFixed(4));
    if (scrollFab) {
      scrollFab.classList.toggle('visible', scrollTop > 340 && maxScroll > 220);
      if (fabRingCircle) fabRingCircle.style.strokeDashoffset = (RING_CIRCUMFERENCE * (1 - ratio)).toFixed(2);
    }
  };
  const scheduleScrollUi = () => { if (!scrollFrameId) scrollFrameId = requestAnimationFrame(syncScrollUi); };
  window.addEventListener('scroll', scheduleScrollUi, { passive: true });
  window.addEventListener('resize', scheduleScrollUi, { passive: true });

  const finishReveal = (element, delayMs = 0) => {
    element.style.setProperty('--reveal-delay', `${delayMs}ms`);
    element.classList.add('sg-reveal', 'sg-in');
    clearTimeout(element._sgRevealTimer);
    element._sgRevealTimer = setTimeout(() => {
      element.classList.remove('sg-reveal', 'sg-in');
      element.style.removeProperty('--reveal-delay');
    }, 640 + delayMs);
  };

  const pulseReveal = (element, delayMs = 0) => {
    if (!canAnimate() || !element) return;
    if (!element.classList.contains('sg-in')) return finishReveal(element, delayMs);
    element.classList.remove('sg-reveal', 'sg-in');
    requestAnimationFrame(() => finishReveal(element, delayMs));
  };

  const revealObserver = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    let batchIdx = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      revealObserver.unobserve(entry.target);
      finishReveal(entry.target, (batchIdx++ % 4) * 55);
    }
  }, { threshold: 0.06, rootMargin: '0px 0px -20px 0px' }) : null;

  const animateKpis = (scope = document) => {
    if (!canAnimate()) return;
    scope.querySelectorAll('.kpi-box strong').forEach((element) => {
      if (element.dataset.counted === '1') return;
      const rect = element.getBoundingClientRect();
      const rawText = element.textContent.trim();
      if (!rect.width || !/^\d+(\.\d+)?$/.test(rawText) || Number(rawText) <= 0) return;
      element.dataset.counted = '1';
      const targetValue = Number(rawText);
      const decimals = rawText.includes('.') ? rawText.split('.')[1].length : 0;
      const startTime = performance.now();
      const tick = (now) => {
        const progress = Math.min(1, (now - startTime) / 680);
        const eased = 1 - Math.pow(1 - progress, 3);
        element.textContent = progress < 1 ? (targetValue * eased).toFixed(decimals) : rawText;
        if (progress < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  };

  const refresh = (scope = document) => {
    window.SG_POINTER?.markDirty?.();
    animateKpis(scope);
    if (!canAnimate()) return;
    const viewHeight = window.innerHeight;
    let visibleIdx = 0;
    scope.querySelectorAll(REVEAL_SELECTOR).forEach((element) => {
      if (element.dataset.revealInit === '1' || element.closest('.hidden') || element.classList.contains('hidden') || element.classList.contains('showcase-collapsed')) return;
      const panel = element.closest('.admin-panel');
      if (panel && !panel.classList.contains('active')) return;
      const rect = element.getBoundingClientRect();
      if (!rect.width && !rect.height) return;
      element.dataset.revealInit = '1';
      if (rect.top < viewHeight * 0.96 || !revealObserver) {
        finishReveal(element, (visibleIdx++ % 6) * 45);
      } else {
        element.classList.add('sg-reveal');
        revealObserver.observe(element);
      }
    });
  };

  const scrollToCard = (element) => {
    if (!element) return;
    const rect = element.getBoundingClientRect();
    if (rect.top > window.innerHeight * 0.78 || rect.bottom > window.innerHeight) {
      element.scrollIntoView({ behavior: canAnimate() ? 'smooth' : 'auto', block: 'nearest' });
    }
  };

  const scrollToSectionStart = (sectionHead) => {
    if (!sectionHead) return;
    if (sectionHead.getBoundingClientRect().top < 78) {
      sectionHead.scrollIntoView({ behavior: canAnimate() ? 'smooth' : 'auto', block: 'start' });
    }
  };

  window.SG_MOTION = {
    refresh: (scope = document) => { refresh(scope); scheduleScrollUi(); },
    pulseReveal,
    scrollToCard,
    scrollToSectionStart,
  };
  syncScrollUi();
  refresh(document);
})();