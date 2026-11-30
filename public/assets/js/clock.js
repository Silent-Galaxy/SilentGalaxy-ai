(() => {
  'use strict';

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const fmtCache = new Map();
  const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let serverOffsetMs = 0, apiSynced = false, visitorTimezone = null, hasRendered = false;

  const getLang = () => window.SG_UI?.getLang?.() || (localStorage.getItem('sg_ui_lang') === 'en' ? 'en' : 'fa');
  const getPrefs = () => {
    if (window.SG_DISPLAY?.getPrefs) return window.SG_DISPLAY.getPrefs();
    try {
      const saved = JSON.parse(localStorage.getItem('sg_prefs') || '{}');
      return {
        timeMode: ['tehran', 'system', 'utc'].includes(saved.timeMode) ? saved.timeMode : 'tehran',
        calendarMode: ['both', 'jalali', 'gregorian'].includes(saved.calendarMode) ? saved.calendarMode : 'both',
        clockFormat: ['24h', '12h'].includes(saved.clockFormat) ? saved.clockFormat : '24h',
      };
    } catch { return { timeMode: 'tehran', calendarMode: 'both', clockFormat: '24h' }; }
  };

  const getFmt = (locale, options) => {
    const key = `${locale}|${JSON.stringify(options)}`;
    let fmt = fmtCache.get(key);
    if (!fmt) { fmt = new Intl.DateTimeFormat(locale, options); fmtCache.set(key, fmt); }
    return fmt;
  };

  const getSystemTimeZone = () => {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || visitorTimezone || undefined; }
    catch { return visitorTimezone || undefined; }
  };

  const getActiveZoneInfo = (timeMode, lang) => {
    if (timeMode === 'system') {
      const tz = getSystemTimeZone();
      const city = tz ? tz.split('/').pop().replace(/_/g, ' ') : '';
      return {
        timeZone: tz,
        pillLabel: lang === 'en' ? `💻 System${city ? ` · ${city}` : ''}` : `💻 زمان سیستم${city ? ` · ${city}` : ''}`,
        badgeText: `${lang === 'en' ? 'System' : 'سیستم'}${city ? ` · ${city}` : ''}`,
        useServerOffset: false,
      };
    }
    if (timeMode === 'utc') {
      return { timeZone: 'UTC', pillLabel: '🌐 UTC', badgeText: `${apiSynced ? 'API' : 'Local'} · UTC`, useServerOffset: true };
    }
    return {
      timeZone: 'Asia/Tehran',
      pillLabel: lang === 'en' ? '🕒 Tehran' : '🕒 تهران',
      badgeText: `${apiSynced ? 'API' : 'Local'} · Tehran`,
      useServerOffset: true,
    };
  };

  const getClockParts = (date, timeZone, lang, clockFormat) => {
    const is12h = clockFormat === '12h';
    const locale = lang === 'en' ? (is12h ? 'en-US' : 'en-GB') : 'fa-IR';
    const zero = lang === 'en' ? '0' : '۰';
    const pad2 = (v) => String(v || '').padStart(2, zero).slice(-2);
    try {
      const parts = Object.fromEntries(getFmt(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: is12h, ...(timeZone ? { timeZone } : {}) }).formatToParts(date).map((p) => [p.type, p.value]));
      const hh = pad2(parts.hour), mm = pad2(parts.minute), ss = pad2(parts.second);
      const rawPeriod = is12h ? (parts.dayPeriod || '') : '';
      const period = lang === 'en' ? rawPeriod : rawPeriod.replace('قبل‌ازظهر', 'ق.ظ').replace('بعدازظهر', 'ب.ظ');
      return { hh, mm, ss, period, text: `${hh}:${mm}:${ss}${period ? ` ${period}` : ''}` };
    } catch {
      const raw = date.toTimeString().slice(0, 8).split(':');
      return { hh: raw[0] || '00', mm: raw[1] || '00', ss: raw[2] || '00', period: '', text: raw.join(':') };
    }
  };

  const getCalendarData = (date, calendar, timeZone, lang) => {
    const isJalali = calendar === 'jalali';
    const locale = lang === 'en' ? `en-US-u-ca-${isJalali ? 'persian' : 'gregory'}` : `fa-IR-u-ca-${isJalali ? 'persian' : 'gregory'}`;
    try {
      const textParts = Object.fromEntries(getFmt(locale, { ...(timeZone ? { timeZone } : {}), weekday: lang === 'en' ? 'short' : 'long', day: 'numeric', month: lang === 'en' && !isJalali ? 'short' : 'long', year: 'numeric' }).formatToParts(date).map((p) => [p.type, p.value]));
      const numParts = Object.fromEntries(getFmt(locale, { ...(timeZone ? { timeZone } : {}), year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date).map((p) => [p.type, p.value]));
      const mainDate = lang === 'en' && !isJalali ? `${textParts.month} ${textParts.day}, ${textParts.year}` : `${textParts.day} ${textParts.month} ${textParts.year}`;
      const numericDate = lang === 'en' && !isJalali ? `${numParts.year}-${numParts.month}-${numParts.day}` : `${numParts.year}/${numParts.month}/${numParts.day}`;
      return { weekday: textParts.weekday || '', mainDate, numericDate, copyText: `${textParts.weekday ? `${textParts.weekday} ` : ''}${mainDate} (${numericDate})` };
    } catch {
      const iso = date.toISOString().slice(0, 10);
      return { weekday: '', mainDate: iso, numericDate: iso, copyText: iso };
    }
  };

  const updateFlipDigit = (slot, nextChar, animateFlip) => {
    if (!slot || slot.dataset.val === nextChar) return;
    const prevChar = slot.dataset.val;
    const top = slot.querySelector('.flip-top'), bottom = slot.querySelector('.flip-bottom');
    const leafTop = slot.querySelector('.flip-leaf-top'), leafBottom = slot.querySelector('.flip-leaf-bottom');
    if (!top || !bottom || !leafTop || !leafBottom) return;
    clearTimeout(slot._flipTimer);
    slot.dataset.val = nextChar;
    if (!animateFlip || !prevChar || reduceMotionQuery.matches) {
      top.textContent = bottom.textContent = leafTop.textContent = leafBottom.textContent = nextChar;
      slot.classList.remove('is-flipping');
      return;
    }
    top.textContent = nextChar;
    leafBottom.textContent = nextChar;
    leafTop.textContent = prevChar;
    bottom.textContent = prevChar;
    if (slot.classList.contains('is-flipping')) {
      slot.classList.remove('is-flipping');
      requestAnimationFrame(() => slot.classList.add('is-flipping'));
    } else {
      slot.classList.add('is-flipping');
    }
    slot._flipTimer = setTimeout(() => {
      bottom.textContent = nextChar;
      leafTop.textContent = nextChar;
      slot.classList.remove('is-flipping');
    }, 350);
  };

  const render = (forceNoAnim = false) => {
    const prefs = getPrefs(), lang = getLang(), zone = getActiveZoneInfo(prefs.timeMode, lang);
    const now = new Date(Date.now() + (zone.useServerOffset ? serverOffsetMs : 0));
    const clock = getClockParts(now, zone.timeZone, lang, prefs.clockFormat);
    const showJalali = prefs.calendarMode !== 'gregorian', showGregorian = prefs.calendarMode !== 'jalali';
    const jalali = getCalendarData(now, 'jalali', zone.timeZone, lang);
    const greg = getCalendarData(now, 'gregorian', zone.timeZone, lang);
    const canFlip = hasRendered && !forceNoAnim && !document.hidden;

    updateFlipDigit($('#flipH1'), clock.hh[0], canFlip);
    updateFlipDigit($('#flipH2'), clock.hh[1], canFlip);
    updateFlipDigit($('#flipM1'), clock.mm[0], canFlip);
    updateFlipDigit($('#flipM2'), clock.mm[1], canFlip);
    updateFlipDigit($('#flipS1'), clock.ss[0], canFlip);
    updateFlipDigit($('#flipS2'), clock.ss[1], canFlip);
    const ampm = $('#flipAmPm'), lbl = $('#liveClockLabel'), syncDot = $('#liveSyncIndicator');
    if (ampm) { ampm.textContent = clock.period; ampm.classList.toggle('hidden', !clock.period); }
    if (lbl) lbl.textContent = zone.pillLabel;
    if (syncDot) syncDot.classList.toggle('is-synced', apiSynced && zone.useServerOffset);

    const setCal = (btnId, data, visible) => {
      const btn = $(btnId);
      if (!btn) return;
      btn.classList.toggle('hidden', !visible);
      btn.dataset.copyValue = data.copyText;
      const wk = $('.cal-weekday', btn), main = $('.cal-main', btn), num = $('.cal-num', btn);
      if (wk) wk.textContent = data.weekday;
      if (main) main.textContent = data.mainDate;
      if (num) num.textContent = data.numericDate;
    };
    setCal('#liveDateJalaliBtn', jalali, showJalali);
    setCal('#liveDateGregorianBtn', greg, showGregorian);

    const pClock = $('#prefPreviewClock');
    if (pClock) {
      pClock.textContent = clock.text;
      const pDates = $('#prefPreviewDates'), pBadge = $('#prefPreviewBadge'), pHint = $('#prefTimeHint');
      if (pDates) pDates.textContent = [showJalali ? jalali.copyText : '', showGregorian ? greg.copyText : ''].filter(Boolean).join('  •  ');
      if (pBadge) pBadge.textContent = zone.badgeText;
      if (pHint) {
        const sysTz = getSystemTimeZone();
        pHint.textContent = lang === 'en' ? `Detected system timezone: ${sysTz || 'Browser default'}` : `منطقه زمانی شناسایی‌شده سیستم شما: ${sysTz || 'پیش‌فرض مرورگر'}`;
      }
    }
    hasRendered = true;
  };

  const syncServerTime = async () => {
    try {
      const t0 = performance.now(), res = await fetch('/api/time', { cache: 'no-store' }), data = await res.json(), t1 = performance.now();
      if (data?.ok && typeof data.nowMs === 'number') {
        serverOffsetMs = data.nowMs + (t1 - t0) / 2 - Date.now();
        apiSynced = true;
        if (typeof data.visitorTimezone === 'string') visitorTimezone = data.visitorTimezone;
        render(true);
      }
    } catch {}
  };

  document.addEventListener('click', async (e) => {
    const dateBtn = e.target.closest?.('#liveDateJalaliBtn, #liveDateGregorianBtn');
    if (dateBtn) {
      const text = dateBtn.dataset.copyValue || $('.cal-main', dateBtn)?.textContent?.trim();
      if (!text) return;
      try {
        if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
        window.SG_UI?.showSnackbar?.(getLang() === 'en' ? `Copied: ${text}` : `تاریخ کپی شد: ${text} ✓`);
      } catch {}
      return;
    }
    if (e.target.closest?.('#liveClockBtn, #liveClockCard')) window.SG_DISPLAY?.openTimeTab?.();
  });

  window.SG_CLOCK = {
    sync: () => render(true),
    calibrate: (nowMs) => { if (typeof nowMs === 'number') { serverOffsetMs = nowMs - Date.now(); apiSynced = true; } },
  };
  render(true);
  setInterval(() => render(false), 1000);
  syncServerTime();
})();