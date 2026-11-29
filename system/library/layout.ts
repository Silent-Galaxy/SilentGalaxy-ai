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
  const script = opts.withScript !== false ? '<script src="/assets/js/app.js?v=14" defer></script>' : '';
  const rawIcon = (opts.siteIcon || '🌌').replace(/[<>&"']/g, '');
  const favicon = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><text y="52" font-size="52">${rawIcon}</text></svg>`)}`;
  const fouchGuard = `<script>(function(){try{var r=document.documentElement,p=JSON.parse(localStorage.getItem('sg_prefs')||'{}'),l=localStorage.getItem('sg_ui_lang');if(p.theme){r.setAttribute('data-theme',p.theme);r.classList.toggle('light',p.theme==='light');r.classList.toggle('dim',p.theme==='dim');}if(p.accent)r.setAttribute('data-accent',p.accent);if(p.font)r.setAttribute('data-font',p.font);if(p.size)r.setAttribute('data-size',p.size);if(l==='en'){r.lang='en';r.dir='ltr';}}catch(e){}})();</script>`;

  return `<!DOCTYPE html>
<html lang="fa" dir="rtl" data-theme="dark" data-accent="cyan" data-font="system" data-size="md">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="dark light">
  <title>${e(opts.title)}</title>
  <link rel="icon" href="${favicon}">
  <link rel="stylesheet" href="/assets/css/style.css?v=17">
  ${fouchGuard}
</head>
<body${cls}${csrf}>
  ${opts.content}
  ${opts.withScript !== false && opts.withDialog !== false ? `
  <dialog id="displayDialog" class="m3-dialog" aria-labelledby="displayDialogTitle">
    <div class="m3-dialog-head">
      <h3 id="displayDialogTitle" data-i18n="dlgTitle">⚙ تنظیمات نمایش و خوانایی</h3>
      <button type="button" class="btn btn-ghost btn-sm" data-close-dialog="displayDialog" aria-label="بستن">✕</button>
    </div>
    <div class="m3-dialog-body stack">
      <div class="pref-row">
        <span class="field-label" data-i18n="dlgTheme">پوسته صفحه</span>
        ${pillBar(null, 'انتخاب پوسته', '<button type="button" class="pill-btn" data-pref-theme="dark" data-i18n="themeDark">تیره</button><button type="button" class="pill-btn" data-pref-theme="dim" data-i18n="themeDim">ملایم</button><button type="button" class="pill-btn" data-pref-theme="light" data-i18n="themeLight">روشن</button>', 'full-width tonal')}
      </div>
      <div class="pref-row">
        <span class="field-label" data-i18n="dlgAccent">رنگ تاکیدی (Material Color)</span>
        <div class="color-palette" role="group" aria-label="انتخاب رنگ پوسته">
          <button type="button" class="color-dot dot-cyan" data-pref-accent="cyan" title="فیروزه‌ای"></button>
          <button type="button" class="color-dot dot-violet" data-pref-accent="violet" title="بنفش"></button>
          <button type="button" class="color-dot dot-emerald" data-pref-accent="emerald" title="زمردی"></button>
          <button type="button" class="color-dot dot-amber" data-pref-accent="amber" title="کهربایی"></button>
          <button type="button" class="color-dot dot-blue" data-pref-accent="blue" title="آبی"></button>
          <button type="button" class="color-dot dot-rose" data-pref-accent="rose" title="سرخ"></button>
          <button type="button" class="color-dot dot-titanium" data-pref-accent="titanium" title="تیتانیوم"></button>
        </div>
      </div>
      <label class="pref-slider">
        <span class="pref-head"><span data-i18n="dlgBrightness">نور صفحه (کاهش خستگی چشم)</span><strong id="brightnessVal" class="notranslate">100%</strong></span>
        <input type="range" id="brightnessRange" class="m3-slider" min="60" max="100" step="5" value="100">
      </label>
      <div class="pref-row">
        <span class="field-label" data-i18n="dlgFont">انتخاب قلم (فونت استاندارد)</span>
        <div class="chip-suggestions" role="group" aria-label="انتخاب قلم">
          <button type="button" class="chip-suggest" data-pref-font="system" data-i18n="fontSystem">سیستم (سریع)</button>
          <button type="button" class="chip-suggest" data-pref-font="vazirmatn">Vazirmatn</button>
          <button type="button" class="chip-suggest" data-pref-font="inter">Inter</button>
          <button type="button" class="chip-suggest" data-pref-font="jetbrains">JetBrains Mono</button>
        </div>
      </div>
      <div class="pref-row">
        <span class="field-label" data-i18n="dlgSize">اندازه متن</span>
        ${pillBar(null, 'انتخاب اندازه متن', '<button type="button" class="pill-btn" data-pref-size="sm" data-i18n="sizeSm">کوچک</button><button type="button" class="pill-btn" data-pref-size="md" data-i18n="sizeMd">متوسط</button><button type="button" class="pill-btn" data-pref-size="lg" data-i18n="sizeLg">بزرگ</button><button type="button" class="pill-btn" data-pref-size="xl" data-i18n="sizeXl">خیلی بزرگ</button>', 'full-width tonal')}
      </div>
      <div class="m3-dialog-actions">
        <button type="button" id="resetDisplayPrefs" class="btn btn-outline btn-sm" data-i18n="dlgReset">بازنشانی پیش‌فرض</button>
        <button type="button" class="btn btn-primary btn-sm" data-close-dialog="displayDialog" data-i18n="dlgSave">تأیید و ذخیره</button>
      </div>
    </div>
  </dialog>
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
</body>
</html>`;
}