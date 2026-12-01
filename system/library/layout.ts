import {
  DISPLAY_DEFAULTS,
  renderDisplayFouchGuard,
  renderDisplayHeadAssets,
  renderDisplayScripts,
  renderDisplaySettingsDialog,
} from './display-settings';
import { renderFontHeadAssets, renderFontScripts } from './fonts';
import { e } from './html';

export interface PageShellOptions {
  title: string;
  siteIcon?: string;
  bodyClass?: string;
  bodyCsrf?: string;
  withScript?: boolean;
  withDialog?: boolean;
  content: string;
}

export const pillBar = (id: string | null, ariaLabel: string, buttons: string, extraClass = '', role = 'group'): string =>
  `<div${id ? ` id="${e(id)}"` : ''} class="pill-bar ${extraClass}" role="${role}" aria-label="${e(ariaLabel)}"><span class="pill-indicator" aria-hidden="true"></span>${buttons}</div>`;

export const kpiGrid = (items: { value: string | number; label: string; i18n?: string }[], extraClass = ''): string =>
  `<div class="kpi-grid ${extraClass}">${items.map((it) => `<div class="kpi-box"><strong class="notranslate">${e(it.value)}</strong><span${it.i18n ? ` data-i18n="${e(it.i18n)}"` : ''}>${e(it.label)}</span></div>`).join('')}</div>`;

export function siteTopbar(opts: { icon: string; brand: string; actions: string; showLang?: boolean }): string {
  const langPicker = opts.showLang !== false ? `
    <div class="lang-switch-group notranslate">
      ${pillBar('langPillBar', 'انتخاب زبان', '<button type="button" class="pill-btn active" data-ui-lang="fa">فا</button><button type="button" class="pill-btn" data-ui-lang="en">EN</button>', 'tonal lang-pill')}
      <button type="button" class="btn btn-ghost btn-sm btn-gt-open" data-open-dialog="translateDialog" title="سایر زبان‌ها (Google Translate)" aria-label="سایر زبان‌ها">🌐</button>
    </div>` : '';

  return `<header class="topbar"><div class="container topbar-inner">
    <div class="brand"><span class="cosmic-icon-wrap notranslate" aria-hidden="true">${e(opts.icon || '🌌')}</span><span>${e(opts.brand)}</span></div>
    <div class="topbar-actions">${langPicker}${opts.actions}</div>
  </div></header>`;
}

export function renderLayout(opts: PageShellOptions): string {
  const cls = opts.bodyClass ? ` class="${e(opts.bodyClass)}"` : '';
  const csrf = opts.bodyCsrf ? ` data-csrf="${e(opts.bodyCsrf)}"` : '';
  const script = opts.withScript !== false
    ? `${renderFontScripts()}\n  ${renderDisplayScripts()}\n  <script src="/assets/js/pointer-effects.js?v=9" defer></script>\n  <script src="/assets/js/motion.js?v=4" defer></script>\n  <script src="/assets/js/showcase.js?v=2" defer></script>\n  <script src="/assets/js/clock.js?v=3" defer></script>\n  <script src="/assets/js/market-charts.js?v=2" defer></script>\n  <script src="/assets/js/market-rates.js?v=6" defer></script>\n  <script src="/assets/js/live-stats.js?v=1" defer></script>\n  <script src="/assets/js/app.js?v=34" defer></script>`
    : '';
  const rawIcon = (opts.siteIcon || '🌌').replace(/[<>&"']/g, '');
  const favicon = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><text y="52" font-size="52">${rawIcon}</text></svg>`)}`;
  return `<!DOCTYPE html>
<html lang="fa" dir="rtl" data-theme="${DISPLAY_DEFAULTS.theme}" data-accent="${DISPLAY_DEFAULTS.accent}" data-font="${DISPLAY_DEFAULTS.font}" data-size="${DISPLAY_DEFAULTS.size}" data-motion="${DISPLAY_DEFAULTS.motionLevel}" data-ambient="${DISPLAY_DEFAULTS.ambientMode}" data-show-market="${DISPLAY_DEFAULTS.showMarket}" data-show-ticker="${DISPLAY_DEFAULTS.showTicker}" data-show-clock="${DISPLAY_DEFAULTS.showClock}" data-show-stats="${DISPLAY_DEFAULTS.showStats}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="dark light">
  <title>${e(opts.title)}</title>
  <link rel="icon" href="${favicon}">
  ${renderDisplayHeadAssets()}
  ${renderFontHeadAssets()}
  <link rel="stylesheet" href="/assets/css/style.css?v=37">\n  <link rel="stylesheet" href="/assets/css/live-stats.css?v=1">\n  <link rel="stylesheet" href="/assets/css/market.css?v=2">\n  <link rel="stylesheet" href="/assets/css/motion.css?v=6">
  ${opts.bodyCsrf ? '<link rel="stylesheet" href="/assets/css/admin-resources.css?v=2">' : ''}
  ${renderDisplayFouchGuard()}
</head>
<body${cls}${csrf}>
  ${opts.content}
  ${opts.withScript !== false && opts.withDialog !== false ? `
  ${renderDisplaySettingsDialog()}
  <dialog id="translateDialog" class="m3-dialog" aria-labelledby="gtDialogTitle">
    <div class="m3-dialog-head">
      <h3 id="gtDialogTitle" data-i18n="gtTitle">🌐 ترجمه به سایر زبان‌ها (Google)</h3>
      <button type="button" class="btn btn-ghost btn-sm" data-close-dialog="translateDialog" aria-label="بستن">✕</button>
    </div>
    <div class="m3-dialog-body stack">
      <p class="muted" data-i18n="gtDesc">زبان فارسی (پیش‌فرض) و انگلیسی به‌صورت بومی و آنی فعال هستند. برای ترجمه کامل متن‌ها به زبان‌های دیگر، از مترجم گوگل زیر استفاده کنید:</p>
      <div id="google_translate_element" class="gt-mount-box"></div>
      <div class="m3-dialog-actions">
        <button type="button" id="resetGoogleTranslate" class="btn btn-outline btn-sm" data-i18n="gtReset">بازگشت به زبان اصلی (فارسی)</button>
        <button type="button" class="btn btn-primary btn-sm" data-close-dialog="translateDialog" data-i18n="closeBtn">بستن</button>
      </div>
    </div>
  </dialog>` : ''}
  ${script}
  ${opts.withScript !== false && opts.bodyCsrf ? '<script src="/assets/js/admin-resources.js?v=1" defer></script>' : ''}
</body>
</html>`;
}