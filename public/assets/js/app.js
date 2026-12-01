(() => {
  'use strict';

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => ctx.querySelectorAll(sel);

  let snackTimer = null;
  const showSnackbar = (msg, isError = false) => {
    let bar = $('.snackbar');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'snackbar';
      bar.setAttribute('role', 'status');
      document.body.appendChild(bar);
    }
    bar.textContent = msg;
    bar.classList.toggle('error', isError);
    bar.classList.add('show');
    clearTimeout(snackTimer);
    snackTimer = setTimeout(() => bar.classList.remove('show'), 2600);
  };

  const root = document.documentElement;

  const EN_DICT = {
    navSettings: 'Settings', navTheme: 'Theme', navDashboard: 'Dashboard', navLogin: 'Admin',
    githubProfile: 'GitHub Profile ↗', contactPrefix: 'Email:', donateBtn: '☕ Support',
    kpiTotal: 'Total Projects', kpiCompleted: 'Completed', kpiHours: 'Logged Hours',
    liveOnline: 'Online', liveToday: 'Today', liveMonth: 'Month', liveYear: 'Year',
    liveTotal: 'Total', liveDevices: 'Devices', liveGithub: 'GitHub', liveDwell: '⏳ Time', liveClock: '🕒 Tehran', liveDateJalali: '📅 Jalali', liveDateGregorian: '📆 Gregorian', calBadgeJalali: 'Solar Hijri', calBadgeGregorian: 'Gregorian', timeSettingsBtn: 'Change',
    filterAll: 'All', status_in_progress: 'In Progress', status_completed: 'Completed',
    status_paused: 'Paused', filterForks: '🍴 Forks', filterFeatured: '⭐ Featured',
    searchPh: '🔍 Search projects, tech stack, summary...',
    emptyFiltered: 'No matching projects found.', emptyAll: 'No projects added yet.',
    forkBadge: 'Fork', hourUnit: 'hrs', hourShort: 'hr', progressLabel: 'Progress',
    stageUnit: 'stages', roadmapTitle: 'Development Roadmap', roadmapEmpty: 'Roadmap: planning stages',
    noDesc: 'No additional description.', githubBtn: 'GitHub ↗', demoBtn: 'Live Demo',
    detailsBtn: 'Details & Roadmap ↗', resDefaultDesc: 'Curated useful tool & resource',
    resVisit: 'Open Link ↗', resDetails: 'Details ↗', resModalCatLbl: 'Category:',
    resModalVisit: 'Visit Website / Bot ↗', closeBtn: 'Close',
    donTitle: '☕ Support & Donations', donSubtitle: 'Your support helps maintain and develop these projects:',
    footerText: 'Engineered with Material Design 3',
    ...(window.SG_DISPLAY?.EN_DICT || {}),
    ...(window.SG_FONTS?.EN_DICT || {}),
    gtTitle: '🌐 Translate to Any Language (Google)',
    gtDesc: 'Persian (default) and English work natively and instantly. Use Google Translate below for all other languages:',
    connectBadge: '✨ Connect & Support',
    connectTitle: 'Social Links, Channels & Support',
    connectSub: 'Explore platforms, follow updates, or support ongoing work with a single click:',
    donateAllBtn: '☕ All Support Options',
    visitShort: 'Open ↗',
    donateVisitBtn: 'Support ↗',
    showcaseCollapse: 'Show less ▴', resSearchPh: '🔍 Search tools, bots, and descriptions...', emptyResourcesFiltered: 'No matching tools or resources found.',
    copyBtn: '📋 Copy',
    gtReset: 'Reset to Original (Persian)',
    sortDefault: 'Default',
    sortMostLiked: '❤️ Most Liked',
    sortNewest: '🕒 Newest',
    sortFeatured: '⭐ Featured',
    featuredBadge: '⭐ Featured',
    marketTitle: 'Live Market & Key Rates',
    marketUnitMg: '1 mg',
    marketUnitGram: '1 gram',
    marketDsTitle: 'TF2 Key (Toman)',
    marketBuyLbl: 'Buy',
    marketSellLbl: 'Sell',
    marketDsVisit: 'View on DragonSteam ↗',
    marketDgTitle: 'Digital Gold & Silver',
    marketGoldLbl: '18K Melted Gold',
    marketSilverLbl: '999 Fine Silver',
    marketGoldVisit: 'Digital Gold ↗',
    marketSilverVisit: 'Digital Silver ↗',
    marketDgSource: '🏛️ Source: Tehran Gold & Jewelry Union suppliers & Iran Mercantile Exchange · Bank Kargoshaei custody',
    marketTfTitle: 'TF2 Key (Crypto)',
    marketTfVisit: 'Trade on TF2Crypto ↗',
    marketCryptoSource: 'Crypto source: Nobitex & CoinGecko',
    marketCoinsHead: '🪙 Gold Coins (TGJU)',
    marketCryptoHead: '💎 Tether & Cryptocurrencies',
    marketCoinsHead: '🪙 Gold Coins (TGJU)',
    marketCryptoHead: '💎 Tether & Cryptocurrencies',
    marketChartBtn: 'Charts',
    marketChartTitle: '📈 Live Market Charts',
    marketTickerTitle: 'Ticker',
    marketDgVisit: 'Digikala Wealth ↗',
    chartStatLow: 'Min',
    chartStatAvg: 'Average',
    chartStatHigh: 'Max',
    chartStatChg: 'Change',
  };

  const SECTION_EN_MAP = {
    'پروژه‌ها و نقشه راه پیشرفت': 'Projects & Development Roadmap',
    'پیگیری شفاف مراحل توسعه و وضعیت پروژه‌ها': 'Transparent development milestones and live progress',
    'ابزارها، ربات‌ها و منابع پیشنهادی': 'Tools, Bots & Curated Resources',
    'سایت‌ها، هوش مصنوعی‌ها و ربات‌های منتخب': 'Selected AI tools, bots, and helpful web resources',
  };

  const clearGoogTransCookies = () => {
    const host = location.hostname;
    const parts = host.split('.');
    const domains = ['', host];
    if (parts.length >= 2) domains.push(`.${parts.slice(-2).join('.')}`, `.${host}`);
    domains.forEach((d) => {
      document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d ? `; domain=${d}` : ''}`;
    });
  };

  const syncAllPillBars = (animate = false) => {
    const jobs = [];
    $$('.pill-bar').forEach((bar) => {
      const indicator = $('.pill-indicator', bar);
      const active = $('.pill-btn.active', bar);
      if (!indicator || !active || !bar.offsetWidth || !active.offsetWidth) return;
      let left, top, width, height;
      if (active.offsetParent === bar) {
        left = active.offsetLeft;
        top = active.offsetTop;
        width = active.offsetWidth;
        height = active.offsetHeight;
      } else {
        const barRect = bar.getBoundingClientRect(), btnRect = active.getBoundingClientRect();
        left = btnRect.left - barRect.left - bar.clientLeft + bar.scrollLeft;
        top = btnRect.top - barRect.top - bar.clientTop;
        width = btnRect.width;
        height = btnRect.height;
      }
      jobs.push({ indicator, active, left, top, width, height, wasReady: indicator.classList.contains('ready') });
    });
    jobs.forEach(({ indicator, active, left, top, width, height, wasReady }) => {
      const pos = `${Math.round(left)}|${Math.round(top)}|${Math.round(width)}|${Math.round(height)}`;
      const changedBtn = Boolean(indicator._lastBtn && indicator._lastBtn !== active);
      if (wasReady && !changedBtn && indicator.dataset.pillPos === pos) return;
      indicator.dataset.pillPos = pos;
      indicator._lastBtn = active;
      const doAnim = animate && wasReady && changedBtn;
      if (!doAnim) indicator.style.transition = 'none';
      else indicator.classList.add('morphing');
      indicator.style.transform = `translate3d(${left}px, ${top}px, 0)`;
      indicator.style.width = `${width}px`;
      indicator.style.height = `${height}px`;
      indicator.classList.add('ready');
      if (!doAnim) {
        void indicator.offsetWidth;
        indicator.style.transition = '';
      } else {
        clearTimeout(indicator._morphTimer);
        indicator._morphTimer = setTimeout(() => indicator.classList.remove('morphing'), 260);
      }
    });
  };

  let uiLang = localStorage.getItem('sg_ui_lang') === 'en' ? 'en' : 'fa';

  const translateTree = (scope) => {
    $$('[data-i18n]', scope).forEach((el) => {
      const key = el.dataset.i18n;
      if (el.dataset.faText === undefined) el.dataset.faText = el.textContent;
      el.textContent = uiLang === 'en' ? (EN_DICT[key] || el.dataset.faText) : el.dataset.faText;
    });
    $$('[data-i18n-ph]', scope).forEach((el) => {
      const key = el.dataset.i18nPh;
      if (el.dataset.faPh === undefined) el.dataset.faPh = el.placeholder;
      el.placeholder = uiLang === 'en' ? (EN_DICT[key] || el.dataset.faPh) : el.dataset.faPh;
    });
  };

  const applyUiLang = (lang, animate = true) => {
    uiLang = lang === 'en' ? 'en' : 'fa';
    localStorage.setItem('sg_ui_lang', uiLang);
    localStorage.removeItem('sg_gt_active');
    clearGoogTransCookies();

    root.lang = uiLang;
    root.dir = uiLang === 'en' ? 'ltr' : 'rtl';
    translateTree(document);

    $$('.section-head h2, .sec-sub').forEach((el) => {
      if (el.classList.contains('sec-sub')) {
        if (el.dataset.faText === undefined) el.dataset.faText = el.textContent.trim();
        el.textContent = uiLang === 'en' ? (SECTION_EN_MAP[el.dataset.faText] || el.dataset.faText) : el.dataset.faText;
      } else {
        for (const node of el.childNodes) {
          if (node.nodeType === 3 && node.textContent.trim()) {
            const raw = el.dataset.faTitle || node.textContent.trim();
            if (!el.dataset.faTitle) el.dataset.faTitle = raw;
            node.textContent = ` ${uiLang === 'en' ? (SECTION_EN_MAP[raw] || raw) : raw} `;
            break;
          }
        }
      }
    });

    $$('.btn-skills-more').forEach((b) => {
      const c = b.dataset.count || '';
      b.dataset.more = uiLang === 'en' ? `+${c} more` : `+${c} مهارت بیشتر`;
      b.dataset.less = uiLang === 'en' ? 'Show less' : 'نمایش کمتر';
      const hidden = b.closest('.skills-wrap')?.querySelector('.extra-skills')?.classList.contains('hidden');
      b.textContent = hidden ? b.dataset.more : b.dataset.less;
    });

    $$('.btn-expand-resources').forEach((b) => {
      const c = b.dataset.count || '';
      b.dataset.show = uiLang === 'en' ? `Show all (${c}) ▾` : `دیدن همه (${c} مورد در این دسته) ▾`;
      b.dataset.hide = uiLang === 'en' ? 'Collapse ▴' : 'بستن موارد اضافی ▴';
      const hidden = b.closest('.resource-category-group')?.querySelector('.resources-rest-wrap')?.classList.contains('hidden');
      b.textContent = hidden ? b.dataset.show : b.dataset.hide;
    });

    const langBar = $('#langPillBar');
    if (langBar) $$('.pill-btn', langBar).forEach((b) => b.classList.toggle('active', b.dataset.uiLang === uiLang));
    window.SG_SHOWCASE?.syncAll?.(); window.SG_CLOCK?.sync?.(); window.SG_MARKET?.sync?.();
    requestAnimationFrame(() => syncAllPillBars(animate));
  };

  let gtLoaded = false;
  const mountGoogleTranslate = () => {
    const mount = $('#google_translate_element');
    if (!mount || gtLoaded) return;
    gtLoaded = true;
    mount.textContent = uiLang === 'en' ? 'Loading Google Translate...' : 'در حال بارگذاری مترجم گوگل...';
    const s = document.createElement('script');
    const timer = setTimeout(() => {
      s.remove();
      gtLoaded = false;
      localStorage.removeItem('sg_gt_active');
      mount.textContent = uiLang === 'en' ? 'Google Translate timed out.' : 'اتصال به گوگل‌ترنسلیت برقرار نشد.';
    }, 5000);
    window.sgTranslateInit = () => {
      clearTimeout(timer);
      mount.textContent = '';
      if (window.google?.translate?.TranslateElement) {
        new window.google.translate.TranslateElement({ pageLanguage: 'fa', autoDisplay: false }, 'google_translate_element');
      }
    };
    s.src = 'https://translate.google.com/translate_a/element.js?cb=sgTranslateInit';
    s.async = true;
    s.onerror = () => {
      clearTimeout(timer);
      s.remove();
      gtLoaded = false;
      localStorage.removeItem('sg_gt_active');
      mount.textContent = uiLang === 'en' ? 'Google Translate unavailable.' : 'سرویس گوگل‌ترنسلیت در دسترس نیست.';
    };
    document.head.appendChild(s);
  };

  $('#google_translate_element')?.addEventListener('change', () => {
    localStorage.setItem('sg_gt_active', '1');
  });

  if (localStorage.getItem('sg_gt_active') === '1') {
    window.addEventListener('load', () => setTimeout(mountGoogleTranslate, 50), { once: true });
  } else {
    clearGoogTransCookies();
  }

  window.SG_UI = { showSnackbar, syncAllPillBars, getLang: () => uiLang };
  if (uiLang === 'en') applyUiLang('en', false);
  else requestAnimationFrame(() => syncAllPillBars(false));

  const applySectionFilter = (sec) => window.SG_SHOWCASE?.syncProjectSection?.(sec, true);

  $$('.section-block .project-search-input').forEach((inp) => {
    inp.addEventListener('input', () => applySectionFilter(inp.closest('.section-block')));
  });

  const adminTabs = $('#adminTabs');
  if (adminTabs) {
    const params = new URLSearchParams(location.search);
    const savedTab = !params.has('edit') && !params.has('tab') ? sessionStorage.getItem('sg_admin_tab') : null;
    if (savedTab && $(`#${savedTab}`)) {
      $$('.pill-btn', adminTabs).forEach((b) => b.classList.toggle('active', b.dataset.tabTarget === savedTab));
      $$('.admin-panel').forEach((p) => p.classList.toggle('active', p.id === savedTab));
    }
    if (savedTab) window.SG_MOTION?.refresh?.($(`#${savedTab}`));
    requestAnimationFrame(() => syncAllPillBars(false));
  }

  const csrf = document.body.dataset.csrf || '';
  const apiPost = async (payload) => {
    const res = await fetch('/admin/api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, csrf_token: csrf }),
    });
    const isJson = res.headers.get('content-type')?.includes('application/json');
    const data = isJson ? await res.json() : null;
    if (!res.ok || !data?.ok) throw new Error(data?.error || `خطا در ارتباط با سرور (${res.status})`);
    return data;
  };

  const updateMetrics = (card, m) => {
    if (!card || !m) return;
    const set = (sel, txt) => { const el = $(sel, card); if (el) el.textContent = txt; };
    const fill = $('[data-progress-fill]', card);
    if (fill) fill.style.width = `${m.progress}%`;
    set('[data-progress-text]', `${m.progress}%`);
    set('[data-stage-count]', `${m.done}/${m.total}`);
    set('[data-total-hours]', Number(m.total_hours).toFixed(1));
  };

  const createStageRow = (st) => {
    const li = document.createElement('li');
    li.className = 'stage-row';
    li.dataset.stageId = String(st.id);
    const label = document.createElement('label');
    label.className = 'stage-label';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.className = 'stage-toggle';
    const span = document.createElement('span');
    const strong = document.createElement('strong');
    strong.textContent = st.title;
    span.appendChild(strong);
    if (st.details) span.appendChild(document.createTextNode(` — ${st.details}`));
    label.append(cb, span);
    const meta = document.createElement('div');
    meta.className = 'stage-meta';
    const pill = document.createElement('span');
    pill.className = 'time-pill';
    pill.textContent = `${Number(st.hours_spent).toFixed(1)} ${uiLang === 'en' ? 'hr' : 'ساعت'}`;
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn-ghost btn-sm stage-delete';
    delBtn.title = 'حذف مرحله';
    delBtn.textContent = '✕';
    meta.append(pill, delBtn);
    li.append(label, meta);
    return li;
  };

  document.addEventListener('click', async (e) => {
    const target = e.target;
    if (target instanceof HTMLDialogElement) { target.close(); return; }

    const ghLink = target.closest?.('a[href*="github.com"]');
    if (ghLink) {
      try {
        const body = JSON.stringify({ target: 'github', url: ghLink.href });
        if (navigator.sendBeacon) navigator.sendBeacon('/api/track-click', new Blob([body], { type: 'application/json' }));
        else fetch('/api/track-click', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
      } catch {}
    }

    const btn = target.closest?.('button, [data-open-dialog]');
    if (!btn) return;

    if (btn.dataset.uiLang) {
      const wasGt = localStorage.getItem('sg_gt_active') === '1';
      applyUiLang(btn.dataset.uiLang, true);
      if (wasGt) location.reload();
      return;
    }
    if (btn.id === 'resetGoogleTranslate') {
      localStorage.removeItem('sg_gt_active');
      localStorage.setItem('sg_ui_lang', 'fa');
      clearGoogTransCookies();
      location.reload();
      return;
    }
    if (btn.dataset.closeDialog) { $(`#${btn.dataset.closeDialog}`)?.close(); return; }
    if (btn.dataset.openDialog) {
      const id = btn.dataset.openDialog;
      $(`#${id}`)?.showModal();
      if (id === 'translateDialog') mountGoogleTranslate();
      if (id === 'displayDialog') requestAnimationFrame(() => syncAllPillBars(false));
      return;
    }
    if (btn.classList.contains('btn-toggle-pwd')) {
      const inp = $(`#${btn.dataset.target}`);
      if (inp) {
        const isPwd = inp.type === 'password';
        inp.type = isPwd ? 'text' : 'password';
        btn.textContent = isPwd ? '🔒' : '👁';
      }
      return;
    }
    if (btn.classList.contains('btn-skills-more')) {
      const wrap = btn.closest('.skills-wrap')?.querySelector('.extra-skills');
      if (wrap) {
        const isHidden = wrap.classList.toggle('hidden');
        btn.textContent = isHidden ? btn.dataset.more : btn.dataset.less;
      }
      return;
    }
    if (btn.dataset.tabTarget) {
      const bar = btn.closest('#adminTabs');
      $$('.pill-btn', bar).forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      syncAllPillBars(true);
      $$('.admin-panel').forEach((p) => p.classList.toggle('active', p.id === btn.dataset.tabTarget));
      sessionStorage.setItem('sg_admin_tab', btn.dataset.tabTarget);
      window.SG_MOTION?.refresh?.($(`#${btn.dataset.tabTarget}`));
      return;
    }
    if (btn.classList.contains('filter-btn')) {
      const bar = btn.closest('.filters.pill-bar');
      $$('.filter-btn', bar).forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      syncAllPillBars(true);
      applySectionFilter(btn.closest('.section-block'));
      return;
    }
    if (btn.classList.contains('resource-info-btn')) {
      const modal = $('#resourceModal');
      if (!modal) return;
      $('#resModalIcon').textContent = btn.dataset.icon || '⚡';
      $('#resModalTitle').textContent = btn.dataset.title || '';
      $('#resModalCat').textContent = btn.dataset.cat || '';
      $('#resModalDesc').textContent = btn.dataset.desc || (uiLang === 'en' ? 'No extra description.' : 'توضیحات تکمیلی ثبت نشده است.');
      const link = $('#resModalLink');
      if (link) link.href = btn.dataset.url || '#';
      modal.showModal();
      return;
    }
    if (btn.classList.contains('project-read-more')) {
      const card = btn.closest('.project-card'), modal = $('#projectModal');
      if (!card || !modal) return;
      $('#pmTitle').textContent = $('h3', card)?.textContent || '';
      const pmDesc = $('#pmDesc');
      if (pmDesc) {
        pmDesc.className = 'modal-desc-box';
        pmDesc.setAttribute('dir', 'auto');
        pmDesc.innerHTML = $('.project-full-desc', card)?.innerHTML || '';
      }
      $('#pmTags').innerHTML = $('.project-full-tags', card)?.innerHTML || $('.tags', card)?.innerHTML || '';
      $('#pmStages').innerHTML = $('.project-full-stages', card)?.innerHTML || '';
      const linksEl = $('#pmLinks');
      linksEl.innerHTML = $('.project-links', card)?.innerHTML || '';
      $('.project-read-more', linksEl)?.remove();
      translateTree(modal);
      modal.showModal();
      return;
    }
    if (btn.classList.contains('btn-reaction')) {
      const bar = btn.closest('.project-reactions-bar');
      const rid = bar?.dataset.resourceId, pid = bar?.dataset.projectId, reactType = btn.dataset.reaction;
      if ((!rid && !pid) || !reactType) return;
      try {
        const res = await fetch(rid ? '/api/react-resource' : '/api/react-project', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(rid ? { resource_id: Number(rid), reaction: reactType } : { project_id: Number(pid), reaction: reactType }),
        });
        const data = await res.json();
        if (data.ok && data.reactions) {
          let totalLikes = 0;
          $$('.btn-reaction', bar).forEach((b) => {
            const c = $('.react-count', b), val = data.reactions[b.dataset.reaction];
            if (typeof val === 'number') { totalLikes += Math.max(0, val); if (c) c.textContent = String(val); }
          });
          const card = bar.closest('.project-card');
          if (card) card.dataset.likes = String(totalLikes);
        }
      } catch {}
      return;
    }
    if (btn.classList.contains('btn-copy-val')) {
      const val = btn.dataset.copy || '';
      if (!val) return;
      try {
        if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(val);
        else {
          const ta = document.createElement('textarea');
          ta.value = val;
          ta.style.cssText = 'position:fixed;opacity:0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
        }
        showSnackbar(uiLang === 'en' ? 'Copied to clipboard ✓' : 'با موفقیت کپی شد ✓');
      } catch {
        showSnackbar(uiLang === 'en' ? 'Could not copy automatically.' : 'لطفاً به صورت دستی کپی کنید.', true);
      }
      return;
    }
    if (btn.classList.contains('btn-quick-emoji')) {
      const inp = $(`#${btn.dataset.target || 'projectEmojiInput'}`);
      if (inp) inp.value = btn.dataset.emoji || '';
      return;
    }
    if (btn.id === 'btnFetchGitHub') {
      const repoUrl = $('#projectRepoUrl')?.value.trim();
      if (!repoUrl) return showSnackbar('لطفاً ابتدا آدرس گیت‌هاب را وارد کنید.', true);
      btn.disabled = true;
      btn.textContent = '⏳ در حال دریافت...';
      try {
        const res = await apiPost({ action: 'fetch_github', repo_url: repoUrl });
        if ($('input[name="title"]') && res.title) $('input[name="title"]').value = res.title;
        if ($('input[name="summary"]') && res.summary) $('input[name="summary"]').value = res.summary;
        if ($('#projectStars') && typeof res.stars === 'number') $('#projectStars').value = String(res.stars);
        if ($('#projectForks') && typeof res.forks === 'number') $('#projectForks').value = String(res.forks);
        if ($('#projectIsFork') && typeof res.is_fork === 'boolean') $('#projectIsFork').checked = res.is_fork;
        if (res.tech_stack) {
          const cf = $('#tab-editor .chip-field'), ht = $('input[name="tech_stack"]', cf);
          if (ht) {
            ht.value = Array.from(new Set([...ht.value.split(','), ...res.tech_stack.split(',')].map((s) => s.trim()).filter(Boolean))).join(', ');
            $('.chip-typer', cf)?.dispatchEvent(new CustomEvent('sync-chips'));
          }
        }
        showSnackbar('اطلاعات با موفقیت از گیت‌هاب واکشی شد ⭐');
      } catch (err) { showSnackbar(err.message, true); }
      finally { btn.disabled = false; btn.textContent = '⚡ واکشی گیت‌هاب'; }
      return;
    }
    if (btn.classList.contains('btn-del-section')) {
      if (!confirm('آیا از حذف این بخش مطمئن هستید؟')) return;
      try {
        await apiPost({ action: 'delete_section', id: Number(btn.dataset.id) });
        showSnackbar('بخش حذف شد.');
        setTimeout(() => location.reload(), 450);
      } catch (err) { showSnackbar(err.message, true); }
      return;
    }
    if (btn.classList.contains('stage-delete')) {
      const row = btn.closest('.stage-row'), card = btn.closest('.admin-project');
      try {
        const data = await apiPost({ action: 'delete_stage', stage_id: Number(row.dataset.stageId) });
        row.remove();
        updateMetrics(card, data.metrics);
        showSnackbar('مرحله با موفقیت حذف شد');
      } catch (err) { showSnackbar(err.message, true); }
    }
  });


  document.addEventListener('change', async (e) => {
    const cb = e.target.closest?.('.stage-toggle');
    if (!cb) return;
    const row = cb.closest('.stage-row'), card = cb.closest('.admin-project');
    try {
      const data = await apiPost({ action: 'toggle_stage', stage_id: Number(row.dataset.stageId), is_completed: cb.checked ? 1 : 0 });
      row.classList.toggle('done', cb.checked);
      updateMetrics(card, data.metrics);
      showSnackbar(cb.checked ? 'مرحله تیک خورد ✓' : 'تیک مرحله برداشته شد');
    } catch (err) {
      cb.checked = !cb.checked;
      showSnackbar(err.message, true);
    }
  });

  document.addEventListener('submit', async (e) => {
    const form = e.target;
    if (form.classList.contains('add-stage-form')) {
      e.preventDefault();
      const card = form.closest('.admin-project'), fd = new FormData(form);
      try {
        const data = await apiPost({
          action: 'add_stage', project_id: Number(form.dataset.projectId),
          title: String(fd.get('title') || '').trim(), details: String(fd.get('details') || '').trim(),
          hours_spent: Number(fd.get('hours_spent') || 0),
        });
        $('.admin-stage-list', card).appendChild(createStageRow(data.stage));
        form.reset();
        $('input[name="hours_spent"]', form).value = '1';
        updateMetrics(card, data.metrics);
        showSnackbar('مرحله جدید اضافه شد ✓');
      } catch (err) { showSnackbar(err.message, true); }
    }
  });

  const pollLiveStats = async () => {
    const todayEl = $('#liveToday');
    if (!todayEl || document.hidden) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const res = await fetch('/api/live-stats', { signal: ctrl.signal });
      const data = await res.json();
      if (data.ok && data.stats) {
        window.SG_CLOCK?.calibrate?.(data.nowMs);
        const s = data.stats;
        todayEl.textContent = String(s.todayVisits);
        if ($('#liveMonth')) $('#liveMonth').textContent = String(s.monthVisits);
        if ($('#liveYear')) $('#liveYear').textContent = String(s.yearVisits);
        if ($('#liveTotal')) $('#liveTotal').textContent = String(s.totalVisits);
        if ($('#liveGhClicks')) $('#liveGhClicks').textContent = String(s.githubClicks);
        const tot = s.mobileVisits + s.desktopVisits;
        const mPct = tot > 0 ? Math.round((s.mobileVisits / tot) * 100) : 0;
        if ($('#liveDevices')) $('#liveDevices').textContent = `📱 ${mPct}% · 💻 ${tot > 0 ? 100 - mPct : 0}%`;
      }
    } catch {}
    finally { clearTimeout(timer); }
  };
  if ($('#liveToday')) setInterval(pollLiveStats, 30000);

  let secondsSpent = 0;
  const tickDwellTimer = () => {
    const timerEl = $('#userDwellTimer');
    if (timerEl) timerEl.textContent = `${String(Math.floor(secondsSpent / 60)).padStart(2, '0')}:${String(secondsSpent % 60).padStart(2, '0')}`;
    secondsSpent++;
  };
  if ($('#userDwellTimer')) {
    tickDwellTimer();
    setInterval(tickDwellTimer, 1000);
  }

  let resizeRaf = 0;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => syncAllPillBars(false));
  });
  if ('ResizeObserver' in window) {
    const pillRo = new ResizeObserver(() => syncAllPillBars(false));
    $$('.pill-bar').forEach((bar) => pillRo.observe(bar));
  }
  document.fonts?.ready?.then(() => syncAllPillBars(false));

  $$('.chip-field').forEach((field) => {
    const hidden = $('input[type="hidden"]', field), box = $('.chip-box', field);
    const typer = $('.chip-typer', field), sugWrap = $('.chip-suggestions', field);
    if (!hidden || !box || !typer || !sugWrap) return;
    const suggestions = (field.dataset.suggestions || '').split(',').map((s) => s.trim()).filter(Boolean);
    let tags = (hidden.value || '').split(',').map((s) => s.trim()).filter(Boolean);

    const sync = () => {
      hidden.value = tags.join(', ');
      $$('.chip-item', box).forEach((el) => el.remove());
      tags.forEach((tag, idx) => {
        const chip = document.createElement('span');
        chip.className = 'chip-item';
        chip.textContent = tag;
        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'chip-remove';
        rm.textContent = '×';
        rm.addEventListener('click', () => { tags.splice(idx, 1); sync(); });
        chip.appendChild(rm);
        box.insertBefore(chip, typer);
      });
      $$('.chip-suggest', sugWrap).forEach((b) => {
        b.classList.toggle('selected', tags.some((t) => t.toLowerCase() === b.dataset.val.toLowerCase()));
      });
    };
    const addTag = (raw) => {
      const val = raw.replace(/,/g, '').trim();
      if (val && !tags.some((t) => t.toLowerCase() === val.toLowerCase())) { tags.push(val); sync(); }
    };
    suggestions.forEach((s) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip-suggest';
      b.dataset.val = s;
      b.textContent = `+ ${s}`;
      b.addEventListener('click', () => addTag(s));
      sugWrap.appendChild(b);
    });
    typer.addEventListener('sync-chips', () => {
      tags = (hidden.value || '').split(',').map((s) => s.trim()).filter(Boolean);
      sync();
    });
    typer.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(typer.value); typer.value = ''; }
      else if (e.key === 'Backspace' && !typer.value && tags.length) { tags.pop(); sync(); }
    });
    typer.addEventListener('blur', () => { if (typer.value.trim()) { addTag(typer.value); typer.value = ''; } });
    box.addEventListener('click', () => typer.focus());
    field.closest('form')?.addEventListener('submit', () => { if (typer.value.trim()) { addTag(typer.value); typer.value = ''; } });
    sync();
  });

  $$('.link-builder').forEach((builder) => {
    const hidden = $('.link-builder-value', builder);
    const rowsWrap = $('.link-builder-rows', builder);
    if (!hidden || !rowsWrap) return;
    const kind = builder.dataset.kind || 'social';
    const clean = (v) => String(v || '').replace(/\|/g, ' ').replace(/\r?\n/g, ' ').trim();

    const sync = () => {
      const lines = [];
      $$('.link-builder-row', rowsWrap).forEach((row) => {
        const em = clean($('.lb-emoji', row)?.value);
        const nm = clean($('.lb-name', row)?.value);
        const nt = clean($('.lb-note', row)?.value);
        const lk = clean($('.lb-link', row)?.value);
        if (nm && lk) lines.push(`${em} | ${nm} | ${nt} | ${lk}`);
      });
      hidden.value = lines.join('\n');
    };

    const createRow = (em = '', nm = '', nt = '', lk = '') => {
      const row = document.createElement('div');
      row.className = 'link-builder-row';
      const mk = (cls, ph, val, lbl, extra = {}) => {
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.className = cls;
        inp.placeholder = ph;
        inp.value = val;
        inp.setAttribute('aria-label', lbl);
        Object.entries(extra).forEach(([k, v]) => inp.setAttribute(k, v));
        return inp;
      };
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn btn-ghost btn-sm lb-del';
      del.title = 'حذف ردیف';
      del.textContent = '✕';
      row.append(
        mk('lb-emoji', kind === 'social' ? '📺' : '☕', em, 'ایموجی', { maxlength: '8' }),
        mk('lb-name', kind === 'social' ? 'نام (مثلاً یوتیوب)' : 'نام (مثلاً دونیت)', nm, 'نام'),
        mk('lb-note', 'توضیح کوتاه کناری (اختیاری)', nt, 'متن کوتاه'),
        mk('lb-link', kind === 'social' ? 'https://youtube.com/@username' : 'https://zarinp.al/... یا شماره کارت / ولت', lk, 'لینک یا آدرس', { dir: 'ltr' }),
        del,
      );
      return row;
    };

    rowsWrap.addEventListener('input', sync);
    rowsWrap.addEventListener('click', (e) => {
      const del = e.target.closest?.('.lb-del');
      if (!del) return;
      const rows = $$('.link-builder-row', rowsWrap);
      if (rows.length > 1) del.closest('.link-builder-row')?.remove();
      else $$('input', rows[0]).forEach((i) => { i.value = ''; });
      sync();
    });

    $('.lb-add', builder)?.addEventListener('click', () => {
      const row = createRow(kind === 'social' ? '🌐' : '☕', '', '', '');
      rowsWrap.appendChild(row);
      $('.lb-name', row)?.focus();
    });

    $$('.lb-preset', builder).forEach((btn) => {
      btn.addEventListener('click', () => {
        const em = btn.dataset.emoji || '';
        const nm = btn.dataset.name || '';
        const nt = btn.dataset.note || '';
        const emptyRow = Array.from($$('.link-builder-row', rowsWrap)).find(
          (r) => !$('.lb-name', r)?.value.trim() && !$('.lb-link', r)?.value.trim(),
        );
        const targetRow = emptyRow || createRow();
        if (!emptyRow) rowsWrap.appendChild(targetRow);
        $('.lb-emoji', targetRow).value = em;
        $('.lb-name', targetRow).value = nm;
        $('.lb-note', targetRow).value = nt;
        sync();
        $('.lb-link', targetRow)?.focus();
      });
    });

    builder.closest('form')?.addEventListener('submit', sync);
  });
})();