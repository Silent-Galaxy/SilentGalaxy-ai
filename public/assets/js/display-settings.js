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
    dlgTheme: 'Theme', themeDark: 'Dark', themeDim: 'Dim', themeLight: 'Light',
    dlgAccent: 'Accent Color (Material)', dlgBrightness: 'Screen Brightness', dlgFont: 'Font Family',
    dlgSize: 'Text Size', sizeSm: 'S', sizeMd: 'M', sizeLg: 'L', sizeXl: 'XL',
    dlgReset: 'Reset', dlgSave: 'Done',
    dlgTimeMode: '🕒 Time Zone & Clock Source', timeTehran: 'Tehran', timeSystem: 'System Time', timeUtc: 'UTC',
    dlgCalMode: '📅 Calendar Display', calBoth: 'Jalali + Gregorian', calJalali: 'Jalali', calGregorian: 'Gregorian',
    dlgClockFmt: '⏱ Clock Format', clock24h: '24-Hour', clock12h: '12-Hour',
  };

  const VALID_TIME_MODES = new Set(['tehran', 'system', 'utc']);
  const VALID_CAL_MODES = new Set(['both', 'jalali', 'gregorian']);
  const VALID_CLOCK_FMTS = new Set(['24h', '12h']);
  const DEF_PREFS = {
    v: 2, theme: 'dark', accent: 'cyan', brightness: 100, font: DEFAULT_FONT, size: 'md',
    timeMode: 'tehran', calendarMode: 'both', clockFormat: '24h',
  };
  let prefs = (() => {
    try {
      const saved = JSON.parse(localStorage.getItem('sg_prefs') || 'null');
      if (!saved || typeof saved !== 'object') return { ...DEF_PREFS };
      const next = { ...DEF_PREFS, ...saved, v: 2 };
      if (!saved.v && saved.font === 'system') next.font = DEFAULT_FONT;
      if (!VALID_FONTS.has(next.font)) next.font = DEF_PREFS.font;
      if (!VALID_TIME_MODES.has(next.timeMode)) next.timeMode = DEF_PREFS.timeMode;
      if (!VALID_CAL_MODES.has(next.calendarMode)) next.calendarMode = DEF_PREFS.calendarMode;
      if (!VALID_CLOCK_FMTS.has(next.clockFormat)) next.clockFormat = DEF_PREFS.clockFormat;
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

  const applyPrefs = (syncPills = true) => {
    const b = syncDimmer(prefs.brightness);
    prefs.brightness = b;
    root.setAttribute('data-theme', prefs.theme);
    root.classList.toggle('light', prefs.theme === 'light');
    root.classList.toggle('dim', prefs.theme === 'dim');
    root.setAttribute('data-accent', prefs.accent || 'cyan');
    root.setAttribute('data-font', prefs.font || DEFAULT_FONT);
    root.setAttribute('data-size', prefs.size || 'md');
    Fonts.ensureWebFont?.(prefs.font);
    root.setAttribute('data-time-mode', prefs.timeMode || 'tehran');
    root.setAttribute('data-calendar-mode', prefs.calendarMode || 'both');
    root.setAttribute('data-clock-format', prefs.clockFormat || '24h');

    const range = $('#brightnessRange'), bVal = $('#brightnessVal');
    if (range) range.value = String(b);
    if (bVal) bVal.textContent = `${b}%`;

    localStorage.setItem('sg_prefs', JSON.stringify(prefs));
    $$('[data-pref-theme]').forEach((el) => el.classList.toggle('active', el.dataset.prefTheme === prefs.theme));
    $$('[data-pref-accent]').forEach((el) => el.classList.toggle('active', el.dataset.prefAccent === (prefs.accent || 'cyan')));
    $$('[data-pref-font]').forEach((el) => {
      const m = el.dataset.prefFont === prefs.font;
      el.classList.toggle('active', m);
      el.classList.toggle('selected', m);
    });
    $$('[data-pref-size]').forEach((el) => el.classList.toggle('active', el.dataset.prefSize === prefs.size));
    if (syncPills) window.SG_UI?.syncAllPillBars?.(Boolean($('#displayDialog')?.open));
    $$('[data-pref-time]').forEach((el) => el.classList.toggle('active', el.dataset.prefTime === prefs.timeMode));
    $$('[data-pref-cal]').forEach((el) => el.classList.toggle('active', el.dataset.prefCal === prefs.calendarMode));
    $$('[data-pref-clockfmt]').forEach((el) => el.classList.toggle('active', el.dataset.prefClockfmt === prefs.clockFormat));
    window.SG_CLOCK?.sync?.();
  };

  applyPrefs(false);

  const switchDialogTab = (tabId = 'dlg-appearance', animate = false) => {
    const tabs = $('#displayDialogTabs');
    if (!tabs) return;
    $$('.pill-btn', tabs).forEach((b) => b.classList.toggle('active', b.dataset.dlgTab === tabId));
    $$('#displayDialog .dlg-panel').forEach((p) => p.classList.toggle('active', p.id === tabId));
    requestAnimationFrame(() => window.SG_UI?.syncAllPillBars?.(animate));
  };

  document.addEventListener('click', (e) => {
    const btn = e.target.closest?.('button, [data-open-dialog]');
    if (!btn) return;
    const uiLang = window.SG_UI?.getLang?.() || (localStorage.getItem('sg_ui_lang') === 'en' ? 'en' : 'fa');

    if (btn.id === 'themeToggle') {
      const seq = ['dark', 'dim', 'light'];
      prefs.theme = seq[(seq.indexOf(prefs.theme) + 1) % seq.length] || 'dark';
      applyPrefs();
      const n = uiLang === 'en' ? { dark: 'Dark', dim: 'Dim', light: 'Light' } : { dark: 'تیره', dim: 'ملایم', light: 'روشن' };
      window.SG_UI?.showSnackbar?.(`${uiLang === 'en' ? 'Theme' : 'پوسته'}: ${n[prefs.theme]}`);
      return;
    }
    if (btn.id === 'openDisplayPrefs') {
      const dlg = $('#displayDialog');
      if (dlg) {
        if (!dlg.open) dlg.showModal();
        requestAnimationFrame(() => {
          window.SG_UI?.syncAllPillBars?.(false);
          Fonts.observeFontCards?.();
          Fonts.scrollToActiveFont?.(false);
        });
      }
      return;
    }
    if (btn.id === 'resetDisplayPrefs') {
      prefs = { ...DEF_PREFS };
      applyPrefs();
      Fonts.scrollToActiveFont?.(true);
      window.SG_UI?.showSnackbar?.(uiLang === 'en' ? 'Display settings reset.' : 'تنظیمات نمایش بازنشانی شد.');
      return;
    }
    if (btn.dataset.prefTheme || btn.dataset.prefAccent || btn.dataset.prefFont || btn.dataset.prefSize || btn.dataset.prefTime || btn.dataset.prefCal || btn.dataset.prefClockfmt) {
      if (btn.dataset.prefTheme) prefs.theme = btn.dataset.prefTheme;
      if (btn.dataset.prefAccent) prefs.accent = btn.dataset.prefAccent;
      if (btn.dataset.prefFont) prefs.font = btn.dataset.prefFont;
      if (btn.dataset.prefSize) prefs.size = btn.dataset.prefSize;
      if (btn.dataset.prefTime) prefs.timeMode = btn.dataset.prefTime;
      if (btn.dataset.prefCal) prefs.calendarMode = btn.dataset.prefCal;
      if (btn.dataset.prefClockfmt) prefs.clockFormat = btn.dataset.prefClockfmt;
      applyPrefs();
    }
  });

  $('#brightnessRange')?.addEventListener('input', (e) => {
    prefs.brightness = Number(e.target.value);
    applyPrefs(false);
  });

  window.SG_DISPLAY = { EN_DICT, DEF_PREFS, applyPrefs, getPrefs: () => ({ ...prefs }) };
})();