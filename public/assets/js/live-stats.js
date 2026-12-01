(() => {
  'use strict';

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const bar = $('#liveStatusBar');
  if (!bar) return;

  const isEn = () => (window.SG_UI?.getLang?.() || (localStorage.getItem('sg_ui_lang') === 'en' ? 'en' : 'fa')) === 'en';
  const fmtNum = (val) => new Intl.NumberFormat(isEn() ? 'en-US' : 'fa-IR').format(Math.max(0, Math.round(Number(val) || 0)));
  const fmtPad2 = (n) => new Intl.NumberFormat(isEn() ? 'en-US' : 'fa-IR', { minimumIntegerDigits: 2, useGrouping: false }).format(Math.max(0, n));

  let state = (() => {
    try { return JSON.parse(bar.dataset.stats || '{}'); } catch { return {}; }
  })();
  let secondsSpent = 0;

  const renderDwell = () => {
    const el = $('#userDwellTimer', bar);
    if (el) el.textContent = `${fmtPad2(Math.floor(secondsSpent / 60))}:${fmtPad2(secondsSpent % 60)}`;
  };

  const renderStats = () => {
    const pct = isEn() ? '%' : '٪';
    const set = (id, val) => { const el = $(id, bar); if (el) el.textContent = fmtNum(val); };
    set('#liveOnlineCount', Math.max(1, Number(state.onlineCount ?? 1)));
    set('#liveToday', state.todayVisits);
    set('#liveMonth', state.monthVisits);
    set('#liveYear', state.yearVisits);
    set('#liveTotal', state.totalVisits);
    set('#liveGhClicks', state.githubClicks);

    const devEl = $('#liveDevices', bar);
    if (devEl) {
      const m = Number(state.mobileVisits) || 0, d = Number(state.desktopVisits) || 0, tot = m + d;
      if (tot <= 0) devEl.textContent = '---';
      else {
        const mPct = Math.round((m / tot) * 100), dPct = 100 - mPct;
        const mEl = $('#liveMobilePct', devEl), dEl = $('#liveDesktopPct', devEl);
        if (mEl && dEl) {
          mEl.textContent = `${fmtNum(mPct)}${pct}`;
          dEl.textContent = `${fmtNum(dPct)}${pct}`;
        } else {
          const p1 = document.createElement('span'), s1 = document.createElement('span');
          const sep = document.createElement('span'), p2 = document.createElement('span'), s2 = document.createElement('span');
          p1.className = 'live-dev-part'; s1.id = 'liveMobilePct'; s1.textContent = `${fmtNum(mPct)}${pct}`; p1.append('📱 ', s1);
          sep.className = 'live-dev-sep'; sep.textContent = '·';
          p2.className = 'live-dev-part'; s2.id = 'liveDesktopPct'; s2.textContent = `${fmtNum(dPct)}${pct}`; p2.append('💻 ', s2);
          devEl.replaceChildren(p1, sep, p2);
        }
      }
    }
    renderDwell();
  };

  const pollLiveStats = async () => {
    if (document.hidden) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const res = await fetch('/api/live-stats', { cache: 'no-store', signal: ctrl.signal });
      const data = await res.json();
      if (data?.ok && data.stats) {
        window.SG_CLOCK?.calibrate?.(data.nowMs);
        state = data.stats;
        renderStats();
      }
    } catch {} finally { clearTimeout(timer); }
  };

  window.SG_LIVE_STATS = {
    sync: renderStats,
    refresh: pollLiveStats,
    bumpGithub: () => { state.githubClicks = (Number(state.githubClicks) || 0) + 1; renderStats(); },
  };

  renderStats();
  setInterval(pollLiveStats, 30_000);
  setInterval(() => { if (!document.hidden) { secondsSpent++; renderDwell(); } }, 1000);
})();