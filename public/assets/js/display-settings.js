(() => {
  'use strict';

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => ctx.querySelectorAll(sel);
  const root = document.documentElement;
  const Fonts = window.SG_FONTS || {};
  const DEFAULT_FONT = Fonts.DEFAULT_FONT || 'bnazanin';
  const VALID_FONTS = Fonts.VALID_FONTS || new Set([DEFAULT_FONT, 'vazirmatn', 'system', 'inter', 'jetbrains']);

  const EN_DICT = {
    dlgTitle: '⚙ Display & Readability',
    dlgTabAppearance: '🎨 Appearance', dlgTabTime: '🕒 Time & Calendar', dlgTabMotion: '✨ Motion & Aura',
    dlgTheme: 'Theme', themeDark: 'Dark', themeDim: 'Dim', themeLight: 'Light',
    dlgAccent: 'Accent Color (Material)', dlgBrightness: 'Screen Brightness', dlgFont: 'Font Family',
    dlgSize: 'Text Size', sizeSm: 'S', sizeMd: 'M', sizeLg: 'L', sizeXl: 'XL',
    dlgReset: 'Reset', dlgSave: 'Done',
    dlgTimeMode: '🕒 Time Zone & Clock Source', timeTehran: 'Tehran', timeSystem: 'System Time', timeUtc: 'UTC',
    dlgCalMode: '📅 Calendar Display', calBoth: 'Jalali + Gregorian', calJalali: 'Jalali', calGregorian: 'Gregorian',
    dlgClockFmt: '⏱ Clock Format', clock24h: '24-Hour', clock12h: '12-Hour',
    dlgMotionPreviewTitle: '✨ Live Ambient Preview',
    dlgMotionLevel: 'Site Animations', motionFull: '✨ Enabled', motionOff: '🛑 No Motion',
    dlgAmbientMode: 'Ambient Glow Pattern', ambientOrbit: '🌀 Orbit', ambientBreathe: '🫧 Breathe',
    ambientWave: '🌊 Wave', ambientRandom: '✨ Random', ambientOff: '⏸ Off',
    dlgAmbientSpeed: 'Ambient Glow Speed',
    dlgTabSections: '🧩 Sections',
    dlgShowMarket: '📊 Live Market & Key Rates',
    dlgShowTicker: '📈 Live Price Ticker Bar (Hidden by default)',
    dlgShowClock: '🕒 Live Clock & Calendar',
    dlgShowStats: '📡 Live Visitor Stats Bar',
    secShow: 'Show',
    secHide: 'Hide',
  };

  const ENUM_SETS = {
    font: VALID_FONTS,
    timeMode: new Set(['tehran', 'system', 'utc']),
    calendarMode: new Set(['both', 'jalali', 'gregorian']),
    clockFormat: new Set(['24h', '12h']),
    motionLevel: new Set(['full', 'off']),
    ambientMode: new Set(['orbit', 'breathe', 'wave', 'random', 'off']),
    showMarket: new Set(['1', '0']),
    showTicker: new Set(['1', '0']),
    showClock: new Set(['1', '0']),
    showStats: new Set(['1', '0']),
  };
  const PREF_CONTROLS = [
    ['theme', 'data-pref-theme', 'prefTheme'],
    ['accent', 'data-pref-accent', 'prefAccent'],
    ['font', 'data-pref-font', 'prefFont'],
    ['size', 'data-pref-size', 'prefSize'],
    ['timeMode', 'data-pref-time', 'prefTime'],
    ['calendarMode', 'data-pref-cal', 'prefCal'],
    ['clockFormat', 'data-pref-clockfmt', 'prefClockfmt'],
    ['motionLevel', 'data-pref-motion', 'prefMotion'],
    ['ambientMode', 'data-pref-ambient', 'prefAmbient'],
    ['showMarket', 'data-pref-show-market', 'prefShowMarket'],
    ['showTicker', 'data-pref-show-ticker', 'prefShowTicker'],
    ['showClock', 'data-pref-show-clock', 'prefShowClock'],
    ['showStats', 'data-pref-show-stats', 'prefShowStats'],
  ];
  const TIME_PREFS = new Set(['timeMode', 'calendarMode', 'clockFormat']);
  const DEF_PREFS = {
    v: 5, theme: 'dark', accent: 'cyan', brightness: 100, font: DEFAULT_FONT, size: 'xl',
    timeMode: 'tehran', calendarMode: 'both', clockFormat: '24h',
    motionLevel: 'full', ambientMode: 'orbit', ambientSpeed: 1,
    showMarket: '1', showTicker: '0', showClock: '1', showStats: '1',
  };
  let prefs = (() => {
    try {
      const saved = JSON.parse(localStorage.getItem('sg_prefs') || 'null');
      if (!saved || typeof saved !== 'object') return { ...DEF_PREFS };
      const next = { ...DEF_PREFS, ...saved, v: 5 };
      if (!saved.v && saved.font === 'system') next.font = DEFAULT_FONT;
      if ((!saved.v || saved.v < 3) && (!saved.size || saved.size === 'md')) next.size = 'xl';
      if (!saved.v || saved.v < 4) next.showTicker = '0'; if (!saved.v || (saved.v < 5 && next.font === 'bnazanin')) next.font = DEFAULT_FONT;
      if (next.motionLevel === 'calm') next.motionLevel = 'full';
      for (const [k, set] of Object.entries(ENUM_SETS)) {
        if (!set.has(next[k])) next[k] = DEF_PREFS[k];
      }
      next.ambientSpeed = Math.min(2.2, Math.max(0.4, Math.round((Number(next.ambientSpeed) || 1) * 10) / 10));
      return next;
    } catch {
      return { ...DEF_PREFS };
    }
  })();

  const syncDimmer = (brightness) => {
    const b = Math.min(100, Math.max(60, Number(brightness) || 100));
    let dimmer = $('#sgDimmer');
    if (b >= 100) { dimmer?.remove(); return b; }
    if (!dimmer) {
      dimmer = document.createElement('div');
      dimmer.id = 'sgDimmer';
      document.body.appendChild(dimmer);
    }
    dimmer.style.opacity = String(Math.min(0.28, ((100 - b) / 100) * 0.7));
    return b;
  };

  const applyPrefs = (syncPills = true, syncClock = true) => {
    const b = syncDimmer(prefs.brightness);
    prefs.brightness = b;
    root.setAttribute('data-theme', prefs.theme);
    root.classList.toggle('light', prefs.theme === 'light');
    root.classList.toggle('dim', prefs.theme === 'dim');
    root.setAttribute('data-accent', prefs.accent || 'cyan');
    root.setAttribute('data-font', prefs.font || DEFAULT_FONT);
    root.setAttribute('data-size', prefs.size || 'xl');
    Fonts.ensureWebFont?.(prefs.font);
    root.setAttribute('data-time-mode', prefs.timeMode || 'tehran');
    root.setAttribute('data-calendar-mode', prefs.calendarMode || 'both');
    root.setAttribute('data-clock-format', prefs.clockFormat || '24h');

    const range = $('#brightnessRange'), bVal = $('#brightnessVal');
    if (range) range.value = String(b);
    if (bVal) bVal.textContent = `${b}%`;

    const speed = Math.min(2.2, Math.max(0.4, Math.round((Number(prefs.ambientSpeed) || 1) * 10) / 10));
    prefs.ambientSpeed = speed;
    root.setAttribute('data-motion', prefs.motionLevel || 'full');
    root.setAttribute('data-ambient', prefs.ambientMode || 'orbit');
    root.setAttribute('data-show-market', prefs.showMarket || '1');
    root.setAttribute('data-show-ticker', prefs.showTicker || '0');
    root.setAttribute('data-show-clock', prefs.showClock || '1');
    root.setAttribute('data-show-stats', prefs.showStats || '1');
    localStorage.setItem('sg_prefs', JSON.stringify(prefs));

    PREF_CONTROLS.forEach(([key, attr]) => {
      const val = prefs[key] ?? DEF_PREFS[key];
      $$(`[${attr}]`).forEach((el) => {
        const match = el.getAttribute(attr) === val;
        el.classList.toggle('active', match);
        if (key === 'font') el.classList.toggle('selected', match);
      });
    });

    const spdRange = $('#ambientSpeedRange'), spdVal = $('#ambientSpeedVal');
    if (spdRange) spdRange.value = String(speed);
    if (spdVal) spdVal.textContent = `${speed.toFixed(1)}×`;

    const isEn = localStorage.getItem('sg_ui_lang') === 'en';
    const modeNames = isEn
      ? { orbit: '🌀 Orbit', breathe: '🫧 Breathe', wave: '🌊 Wave', random: '✨ Random', off: '⏸ Off' }
      : { orbit: '🌀 چرخشی', breathe: '🫧 نفس‌کش', wave: '🌊 موجی', random: '✨ تصادفی', off: '⏸ متوقف' };
    const mBadge = $('#prefMotionBadge'), mHint = $('#prefMotionHint');
    const isMotionOff = prefs.motionLevel === 'off';
    if (mBadge) {
      mBadge.textContent = isMotionOff
        ? (isEn ? '🛑 No Motion' : '🛑 بدون حرکت')
        : `${modeNames[prefs.ambientMode] || modeNames.orbit} · ${speed.toFixed(1)}×`;
    }
    if (mHint) {
      mHint.textContent = isMotionOff || prefs.ambientMode === 'off'
        ? (isEn ? 'Ambient glow is paused. Pick any pattern or move the slider to resume.' : 'حرکت خودکار متوقف است؛ با انتخاب هر الگو یا تغییر سرعت دوباره فعال می‌شود.')
        : (isEn ? 'Runs automatically on mobile & idle mouse; follows your cursor smoothly.' : 'روی موبایل و هنگام بی‌تحرکی موس دور صفحه می‌چرخد؛ با حرکت موس دنبال دست شما می‌آید.');
    }
    const modeRow = $('#ambientModeRow'), speedRow = $('#ambientSpeedRow');
    if (modeRow) modeRow.style.opacity = isMotionOff ? '0.6' : '';
    if (speedRow) speedRow.style.opacity = isMotionOff || prefs.ambientMode === 'off' ? '0.6' : '';

    if (syncPills) window.SG_UI?.syncAllPillBars?.(Boolean($('#displayDialog')?.open));
    if (syncClock) window.SG_CLOCK?.sync?.();
    window.dispatchEvent(new CustomEvent('sg-prefs-change', { detail: { ...prefs } }));
  };

  applyPrefs(false, false);

  const syncDialogBars = (animate = false) => {
    requestAnimationFrame(() => window.SG_UI?.syncAllPillBars?.(animate));
    setTimeout(() => window.SG_UI?.syncAllPillBars?.(false), 300);
  };

  const switchDialogTab = (tabId = 'dlg-appearance', animate = false) => {
    const tabs = $('#displayDialogTabs');
    if (!tabs) return;
    $$('.pill-btn', tabs).forEach((b) => b.classList.toggle('active', b.dataset.dlgTab === tabId));
    $$('#displayDialog .dlg-panel').forEach((p) => p.classList.toggle('active', p.id === tabId));
    syncDialogBars(animate);
    window.dispatchEvent(new CustomEvent('sg-prefs-change', { detail: { ...prefs } }));
  };

  const openDialogTab = (tabId = 'dlg-appearance') => {
    const dlg = $('#displayDialog');
    if (!dlg) return;
    if (!dlg.open) dlg.showModal();
    switchDialogTab(tabId, false);
    Fonts.observeFontCards?.();
    Fonts.scrollToActiveFont?.(false);
  };

  document.addEventListener('click', (e) => {
    const btn = e.target.closest?.('button, [data-open-dialog]');
    if (!btn) return;
    const uiLang = window.SG_UI?.getLang?.() || (localStorage.getItem('sg_ui_lang') === 'en' ? 'en' : 'fa');

    if (btn.dataset.dlgTab) { switchDialogTab(btn.dataset.dlgTab, true); return; }
    if (btn.id === 'themeToggle') {
      const seq = ['dark', 'dim', 'light'];
      prefs.theme = seq[(seq.indexOf(prefs.theme) + 1) % seq.length] || 'dark';
      applyPrefs(true, false);
      const n = uiLang === 'en' ? { dark: 'Dark', dim: 'Dim', light: 'Light' } : { dark: 'تیره', dim: 'ملایم', light: 'روشن' };
      window.SG_UI?.showSnackbar?.(`${uiLang === 'en' ? 'Theme' : 'پوسته'}: ${n[prefs.theme]}`);
      return;
    }
    if (btn.id === 'openDisplayPrefs') { openDialogTab('dlg-appearance'); return; }
    if (btn.id === 'resetDisplayPrefs') {
      prefs = { ...DEF_PREFS };
      applyPrefs(true, true);
      Fonts.scrollToActiveFont?.(true);
      window.SG_UI?.showSnackbar?.(uiLang === 'en' ? 'Display settings reset.' : 'تنظیمات نمایش بازنشانی شد.');
      return;
    }
    const matched = PREF_CONTROLS.find(([, , dsKey]) => btn.dataset[dsKey] !== undefined);
    if (matched) {
      const [key, , dsKey] = matched;
      prefs[key] = btn.dataset[dsKey];
      if (key === 'ambientMode' && prefs.ambientMode !== 'off') prefs.motionLevel = 'full';
      applyPrefs(true, TIME_PREFS.has(key));
    }
  });

  $('#brightnessRange')?.addEventListener('input', (e) => {
    prefs.brightness = Number(e.target.value);
    applyPrefs(false, false);
  });

  $('#ambientSpeedRange')?.addEventListener('input', (e) => {
    const wasStopped = prefs.motionLevel === 'off' || prefs.ambientMode === 'off';
    prefs.ambientSpeed = Number(e.target.value);
    if (prefs.motionLevel === 'off') prefs.motionLevel = 'full';
    if (prefs.ambientMode === 'off') prefs.ambientMode = 'orbit';
    applyPrefs(wasStopped, false);
  });

  window.SG_DISPLAY = {
    EN_DICT, DEF_PREFS, applyPrefs,
    openTimeTab: () => openDialogTab('dlg-time'),
    openMotionTab: () => openDialogTab('dlg-motion'),
    getPrefs: () => ({ ...prefs }),
  };
})();