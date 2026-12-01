import { e } from '../../system/library/html';
import type { AnalyticsStats } from '../../system/types';

const fmtFa = (val: number): string => new Intl.NumberFormat('fa-IR').format(Math.max(0, Math.round(val)));

export function renderLiveStatsBar(stats: AnalyticsStats): string {
  const totalDev = stats.mobileVisits + stats.desktopVisits;
  const mobilePct = totalDev > 0 ? Math.round((stats.mobileVisits / totalDev) * 100) : 0;
  const desktopPct = totalDev > 0 ? 100 - mobilePct : 0;
  const online = Math.max(1, Number(stats.onlineCount ?? 1));
  const safeInit = e(JSON.stringify({ ...stats, onlineCount: online }));
  const devicesHtml = totalDev > 0
    ? `<span class="live-dev-part">📱 <span id="liveMobilePct">${fmtFa(mobilePct)}٪</span></span><span class="live-dev-sep">·</span><span class="live-dev-part">💻 <span id="liveDesktopPct">${fmtFa(desktopPct)}٪</span></span>`
    : '---';

  return `
      <div id="liveStatusBar" class="live-status-bar m3-live-bar full-span" role="status" aria-label="وضعیت زنده سایت" data-stats="${safeInit}">
        <div class="live-status-item live-online-pill">
          <span class="pulse-dot" aria-hidden="true"></span>
          <strong id="liveOnlineCount" class="live-val notranslate">${fmtFa(online)}</strong>
          <span id="liveOnlineLabel" class="live-lbl" data-i18n="liveOnline">آنلاین</span>
        </div>
        <div class="live-status-item"><span class="live-lbl" data-i18n="liveToday">امروز</span><strong id="liveToday" class="live-val notranslate">${fmtFa(stats.todayVisits)}</strong></div>
        <div class="live-status-item"><span class="live-lbl" data-i18n="liveMonth">این ماه</span><strong id="liveMonth" class="live-val notranslate">${fmtFa(stats.monthVisits)}</strong></div>
        <div class="live-status-item"><span class="live-lbl" data-i18n="liveYear">امسال</span><strong id="liveYear" class="live-val notranslate">${fmtFa(stats.yearVisits)}</strong></div>
        <div class="live-status-item"><span class="live-lbl" data-i18n="liveTotal">کل</span><strong id="liveTotal" class="live-val notranslate">${fmtFa(stats.totalVisits)}</strong></div>
        <div class="live-status-item live-devices-item"><span class="live-lbl" data-i18n="liveDevices">دستگاه</span><strong id="liveDevices" class="live-val live-dev-val notranslate">${devicesHtml}</strong></div>
        <div class="live-status-item"><span class="live-lbl" data-i18n="liveGithub">گیت‌هاب</span><strong id="liveGhClicks" class="live-val notranslate">${fmtFa(stats.githubClicks)}</strong></div>
        <div class="live-status-item"><span class="live-lbl" data-i18n="liveDwell">⏱ حضور</span><strong id="userDwellTimer" class="live-val tabular-timer notranslate">۰۰:۰۰</strong></div>
      </div>`;
}