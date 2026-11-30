(() => {
  'use strict';

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => ctx.querySelectorAll(sel);
  const getLang = () => window.SG_UI?.getLang?.() || (localStorage.getItem('sg_ui_lang') === 'en' ? 'en' : 'fa');

  const UNIT_LABELS = {
    unitProjects: { fa: 'پروژه', en: 'projects' },
    unitResources: { fa: 'مورد', en: 'items' },
    unitCategories: { fa: 'دسته‌بندی', en: 'categories' },
    unitLinks: { fa: 'مسیر', en: 'links' },
  };

  const num = (el, key, def = 0) => Number(el.dataset[key] ?? def) || 0;
  const createdTs = (el) => {
    const raw = el.dataset.created || '';
    const t = raw ? Date.parse(raw.includes('T') ? raw : `${raw.replace(' ', 'T')}Z`) : NaN;
    return Number.isFinite(t) ? t : num(el, 'id');
  };

  function compareItems(a, b, mode) {
    if (mode === 'most_liked') return (num(b, 'likes') - num(a, 'likes')) || (createdTs(b) - createdTs(a)) || (num(b, 'id') - num(a, 'id'));
    if (mode === 'newest') return (createdTs(b) - createdTs(a)) || (num(b, 'id') - num(a, 'id'));
    if (mode === 'featured') return (num(b, 'featured') - num(a, 'featured')) || (num(b, 'likes') - num(a, 'likes')) || (num(a, 'order') - num(b, 'order')) || (num(b, 'id') - num(a, 'id'));
    return num(a, 'homeIdx') - num(b, 'homeIdx');
  }

  function indexHomeItems() {
    $$('.project-section').forEach((sec) => {
      $$('.project-item-card', sec).forEach((card, idx) => {
        if (card.dataset.homeIdx === undefined) card.dataset.homeIdx = String(idx);
      });
    });
    $$('.resource-section').forEach((sec) => {
      $$('.resource-category-group', sec).forEach((group, gIdx) => {
        $$('.resource-card', group).forEach((card, idx) => {
          if (card.dataset.homeIdx === undefined) card.dataset.homeIdx = String(idx);
          if (card.dataset.homeGroup === undefined) card.dataset.homeGroup = String(gIdx);
        });
      });
    });
  }

  function updateShowcaseBar(group, totalMatching, shownCount, initialLimit, stepCount) {
    const moreBar = $(':scope > .showcase-bar', group);
    if (!moreBar) return;
    const hideBar = totalMatching <= initialLimit;
    moreBar.classList.toggle('hidden', hideBar);
    if (hideBar) return;

    const lang = getLang();
    const remaining = Math.max(0, totalMatching - shownCount);
    const nextStep = Math.min(stepCount, remaining);
    const pct = totalMatching > 0 ? Math.round((shownCount / totalMatching) * 100) : 0;

    const label = $('.showcase-count-label', moreBar);
    if (label) {
      const unitInfo = UNIT_LABELS[label.dataset.unitKey || group.dataset.unitKey || ''] || { fa: label.dataset.unitFa || 'مورد', en: 'items' };
      label.innerHTML = lang === 'en'
        ? `Showing <strong class="notranslate">${shownCount}</strong> of <strong class="notranslate">${totalMatching}</strong> ${unitInfo.en}`
        : `نمایش <strong class="notranslate">${shownCount}</strong> از <strong class="notranslate">${totalMatching}</strong> ${unitInfo.fa}`;
    }
    const fill = $('.showcase-mini-fill', moreBar);
    if (fill) fill.style.width = `${pct}%`;

    const moreBtn = $('.btn-showcase-more', moreBar);
    if (moreBtn) {
      moreBtn.classList.toggle('hidden', remaining <= 0);
      moreBtn.textContent = lang === 'en' ? `Show more (+${nextStep}) ▾` : `دیدن بیشتر (+${nextStep}) ▾`;
    }
    const allBtn = $('.btn-showcase-all', moreBar);
    if (allBtn) {
      allBtn.classList.toggle('hidden', remaining <= stepCount);
      allBtn.textContent = lang === 'en' ? `Show all (${totalMatching}) ▾` : `دیدن همه (${totalMatching}) ▾`;
    }
    const lessBtn = $('.btn-showcase-less', moreBar);
    if (lessBtn) {
      lessBtn.classList.toggle('hidden', shownCount <= initialLimit);
      lessBtn.textContent = lang === 'en' ? 'Show less ▴' : 'نمایش کمتر ▴';
    }
  }

  function syncGroup(group, matcher = null, newlyRevealedStart = -1) {
    if (!group) return { totalMatching: 0, firstNewCard: null };
    const itemSelector = group.dataset.showcaseItem || '.project-item-card';
    const initialLimit = Math.max(1, Number(group.dataset.initialVisible || 3));
    const stepCount = Math.max(1, Number(group.dataset.stepCount || 3));
    const expandedAll = group.dataset.expandedAll === '1';
    const currentLimit = Math.max(initialLimit, Number(group.dataset.visibleLimit || initialLimit));

    const matchingItems = [];
    $$(itemSelector, group).forEach((item) => {
      if (!matcher || matcher(item)) matchingItems.push(item);
      else {
        item.classList.add('hidden');
        item.classList.remove('showcase-collapsed');
      }
    });

    const effectiveLimit = expandedAll ? matchingItems.length : Math.min(currentLimit, matchingItems.length);
    let firstNewCard = null;
    matchingItems.forEach((item, idx) => {
      const shouldShow = idx < effectiveLimit;
      const wasHidden = item.classList.contains('hidden') || item.classList.contains('showcase-collapsed');
      item.classList.remove('hidden');
      item.classList.toggle('showcase-collapsed', !shouldShow);
      if (shouldShow && wasHidden) {
        if (newlyRevealedStart >= 0 && idx >= newlyRevealedStart && !firstNewCard) firstNewCard = item;
        const staggerIdx = newlyRevealedStart >= 0 ? Math.max(0, idx - newlyRevealedStart) : idx;
        window.SG_MOTION?.pulseReveal?.(item, (staggerIdx % 4) * 50);
      }
    });

    updateShowcaseBar(group, matchingItems.length, effectiveLimit, initialLimit, stepCount);
    window.SG_MOTION?.refresh?.(group);
    return { totalMatching: matchingItems.length, firstNewCard };
  }

  function syncProjectSection(sec, resetLimit = false, newlyRevealedStart = -1) {
    if (!sec) return null;
    indexHomeItems();
    if (resetLimit) {
      sec.dataset.expandedAll = '0';
      sec.dataset.visibleLimit = sec.dataset.initialVisible || '3';
    }
    const activeFilter = ($('.filters.pill-bar .filter-btn.active', sec)?.dataset.filter || 'all').trim();
    const activeSort = ($('.proj-sort-bar .proj-sort-btn.active', sec)?.dataset.projSort || 'default').trim();
    const query = ($('.project-search-input', sec)?.value || '').trim().toLowerCase();
    const grid = $('.projects-grid', sec);
    if (grid) {
      Array.from($$('.project-item-card', grid))
        .sort((a, b) => compareItems(a, b, activeSort))
        .forEach((card) => grid.appendChild(card));
    }
    const result = syncGroup(sec, (card) => {
      const status = (card.dataset.status || '').trim();
      const matchFilter =
        activeFilter === 'all' ? true
        : activeFilter === 'forks' ? card.dataset.fork === '1'
        : activeFilter === 'featured' ? card.dataset.featured === '1'
        : status === activeFilter;
      return matchFilter && (!query || (card.dataset.search || '').includes(query));
    }, newlyRevealedStart);
    $('.empty-filter-state', sec)?.classList.toggle('hidden', result.totalMatching > 0);
    return result.firstNewCard;
  }

  function getResourceMatcher(sec, group) {
    const activeCat = $('.res-filters .res-filter-btn.active', sec)?.dataset.resFilter || 'all';
    const query = ($('.res-search-input', sec)?.value || '').trim().toLowerCase();
    const catMatch = activeCat === 'all' || group.dataset.category === activeCat;
    return (card) => catMatch && (!query || (card.dataset.search || '').includes(query));
  }

  function restoreResourceGroups(sec) {
    const groups = Array.from($$('.resource-category-group', sec));
    const cards = Array.from($$('.resource-card', sec)).sort((a, b) => num(a, 'homeIdx') - num(b, 'homeIdx'));
    cards.forEach((card) => {
      const targetGrid = $('.projects-grid', groups[num(card, 'homeGroup')]);
      if (targetGrid && card.parentElement !== targetGrid) targetGrid.appendChild(card);
      else if (targetGrid) targetGrid.appendChild(card);
    });
  }

  function syncResourceSection(sec, resetLimits = false, newlyRevealedStart = -1) {
    if (!sec) return null;
    indexHomeItems();
    const activeCat = $('.res-filters .res-filter-btn.active', sec)?.dataset.resFilter || 'all';
    const activeSort = $('.res-sort-bar .res-sort-btn.active', sec)?.dataset.resSort || 'default';
    const query = ($('.res-search-input', sec)?.value || '').trim().toLowerCase();
    const catContainer = $('.resource-categories-container', sec);
    const flatWrap = $('.resource-flat-showcase', sec);
    const flatGrid = $('.resource-flat-grid', sec);

    if (activeSort === 'default' && catContainer) {
      restoreResourceGroups(sec);
      catContainer.classList.remove('hidden');
      flatWrap?.classList.add('hidden');
      if (resetLimits) {
        catContainer.dataset.expandedAll = '0';
        catContainer.dataset.visibleLimit = catContainer.dataset.initialVisible || '2';
      }
      $$('.resource-category-group', catContainer).forEach((group) => {
        if (resetLimits) {
          group.dataset.expandedAll = '0';
          group.dataset.visibleLimit = group.dataset.initialVisible || '3';
        }
        const { totalMatching } = syncGroup(group, getResourceMatcher(sec, group));
        group.dataset.matchCount = String(totalMatching);
        group.classList.toggle('hidden', totalMatching === 0);
      });
      const res = syncGroup(catContainer, (group) => Number(group.dataset.matchCount || 0) > 0, newlyRevealedStart);
      $('.empty-filter-state', sec)?.classList.toggle('hidden', res.totalMatching > 0);
      return res.firstNewCard;
    }

    if (flatWrap && flatGrid) {
      const isMatch = (card) =>
        (activeCat === 'all' || card.dataset.category === activeCat) &&
        (activeSort !== 'featured' || card.dataset.featured === '1') &&
        (!query || (card.dataset.search || '').includes(query));
      Array.from($$('.resource-card', sec))
        .sort((a, b) => ((isMatch(b) ? 1 : 0) - (isMatch(a) ? 1 : 0)) || compareItems(a, b, activeSort))
        .forEach((card) => flatGrid.appendChild(card));
      catContainer?.classList.add('hidden');
      if (resetLimits) {
        flatWrap.dataset.expandedAll = '0';
        flatWrap.dataset.visibleLimit = flatWrap.dataset.initialVisible || '3';
      }
      const res = syncGroup(flatWrap, isMatch, newlyRevealedStart);
      flatWrap.classList.toggle('hidden', res.totalMatching === 0);
      $('.empty-filter-state', sec)?.classList.toggle('hidden', res.totalMatching > 0);
      return res.firstNewCard;
    }
    return null;
  }

  function resyncSingleGroup(group, newlyRevealedStart) {
    if (group.classList.contains('project-section')) return syncProjectSection(group, false, newlyRevealedStart);
    if (group.classList.contains('resource-categories-container')) return syncGroup(group, (g) => Number(g.dataset.matchCount || 0) > 0, newlyRevealedStart).firstNewCard;
    if (group.classList.contains('resource-flat-showcase')) return syncResourceSection(group.closest('.resource-section'), false, newlyRevealedStart);
    if (group.classList.contains('resource-category-group')) {
      const sec = group.closest('.resource-section');
      return syncGroup(group, sec ? getResourceMatcher(sec, group) : null, newlyRevealedStart).firstNewCard;
    }
    return syncGroup(group, null, newlyRevealedStart).firstNewCard;
  }

  function syncAll() {
    indexHomeItems();
    $$('.project-section').forEach((sec) => syncProjectSection(sec));
    $$('.resource-section').forEach((sec) => syncResourceSection(sec));
    $$('.connect-shell[data-showcase-group]').forEach((group) => syncGroup(group));
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest?.('.btn-showcase-more, .btn-showcase-all, .btn-showcase-less, .res-filter-btn, .res-sort-btn, .proj-sort-btn');
    if (!btn) return;
    if (btn.classList.contains('res-filter-btn') || btn.classList.contains('res-sort-btn')) {
      const bar = btn.closest('.pill-bar');
      $$('.pill-btn', bar).forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      window.SG_UI?.syncAllPillBars?.(true);
      syncResourceSection(btn.closest('.resource-section'), true);
      return;
    }
    if (btn.classList.contains('proj-sort-btn')) {
      const bar = btn.closest('.pill-bar');
      $$('.pill-btn', bar).forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      window.SG_UI?.syncAllPillBars?.(true);
      syncProjectSection(btn.closest('.project-section'), true);
      return;
    }
    const group = btn.closest('[data-showcase-group]');
    if (!group) return;
    const prevLimit = Number(group.dataset.visibleLimit || group.dataset.initialVisible || 3);
    if (btn.classList.contains('btn-showcase-more')) {
      const step = Math.max(1, Number(group.dataset.stepCount || 3));
      group.dataset.visibleLimit = String(prevLimit + step);
      window.SG_MOTION?.scrollToCard?.(resyncSingleGroup(group, prevLimit));
    } else if (btn.classList.contains('btn-showcase-all')) {
      group.dataset.expandedAll = '1';
      window.SG_MOTION?.scrollToCard?.(resyncSingleGroup(group, prevLimit));
    } else if (btn.classList.contains('btn-showcase-less')) {
      group.dataset.expandedAll = '0';
      group.dataset.visibleLimit = group.dataset.initialVisible || '3';
      resyncSingleGroup(group, -1);
      window.SG_MOTION?.scrollToSectionStart?.($(':scope > .section-head, :scope > .resource-category-head, :scope > .connect-head', group) || group.closest('.section-block') || group);
    }
  });

  $$('.resource-section .res-search-input').forEach((inp) => {
    inp.addEventListener('input', () => syncResourceSection(inp.closest('.resource-section'), true));
  });

  window.SG_SHOWCASE = { syncAll, syncProjectSection, syncResourceSection };
  syncAll();
})();