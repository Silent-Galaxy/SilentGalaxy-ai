import { DEFAULT_FONT_ID, renderFontPicker } from './fonts';
import { e } from './html';

export const DISPLAY_DEFAULTS = {
  theme: 'dark',
  accent: 'cyan',
  font: DEFAULT_FONT_ID,
  size: 'md',
  timeMode: 'tehran',
  clockFormat: '24h',
  calendarMode: 'both',
} as const;

const segPillBar = (ariaLabel: string, buttons: string): string =>
  `<div class="pill-bar full-width tonal" role="group" aria-label="${e(ariaLabel)}"><span class="pill-indicator" aria-hidden="true"></span>${buttons}</div>`;

export function renderDisplayHeadAssets(): string {
  return '<link rel="stylesheet" href="/assets/css/display-settings.css?v=4">';
}

export function renderDisplayScripts(): string {
  return '<script src="/assets/js/display-settings.js?v=3" defer></script>';
}

export function renderDisplayFouchGuard(): string {
  return `<script>(function(){try{var r=document.documentElement,p=JSON.parse(localStorage.getItem('sg_prefs')||'{}'),l=localStorage.getItem('sg_ui_lang');if(p.theme){r.setAttribute('data-theme',p.theme);r.classList.toggle('light',p.theme==='light');r.classList.toggle('dim',p.theme==='dim');}if(p.accent)r.setAttribute('data-accent',p.accent);var fn=p.font&&(!p.v&&p.font==='system'?'${DEFAULT_FONT_ID}':p.font);if(fn)r.setAttribute('data-font',fn);if(p.size)r.setAttribute('data-size',p.size);if(l==='en'){r.lang='en';r.dir='ltr';}}catch(e){}})();</script>`;
}

export function renderDisplaySettingsDialog(): string {
  return `<dialog id="displayDialog" class="m3-dialog" aria-labelledby="displayDialogTitle">
    <div class="m3-dialog-head">
      <h3 id="displayDialogTitle" data-i18n="dlgTitle">⚙ تنظیمات نمایش و خوانایی</h3>
      <button type="button" class="btn btn-ghost btn-sm" data-close-dialog="displayDialog" aria-label="بستن">✕</button>
    </div>
    <div class="m3-dialog-body stack">
      <div id="displayDialogTabs" class="pill-bar full-width tonal dlg-tabs" role="tablist" aria-label="بخش‌های تنظیمات">
        <span class="pill-indicator" aria-hidden="true"></span>
        <button type="button" class="pill-btn active" data-dlg-tab="dlg-appearance" role="tab" data-i18n="dlgTabAppearance">🎨 ظاهر و خوانایی</button>
        <button type="button" class="pill-btn" data-dlg-tab="dlg-time" role="tab" data-i18n="dlgTabTime">🕒 زمان و تقویم</button>
      </div>
      <div id="dlg-appearance" class="dlg-panel stack active" role="tabpanel">
        <div class="pref-row">
          <span class="field-label" data-i18n="dlgTheme">پوسته صفحه</span>
          ${segPillBar('انتخاب پوسته', '<button type="button" class="pill-btn" data-pref-theme="dark" data-i18n="themeDark">تیره</button><button type="button" class="pill-btn" data-pref-theme="dim" data-i18n="themeDim">ملایم</button><button type="button" class="pill-btn" data-pref-theme="light" data-i18n="themeLight">روشن</button>')}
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
        ${renderFontPicker()}
        <div class="pref-row">
          <span class="field-label" data-i18n="dlgSize">اندازه متن</span>
          ${segPillBar('انتخاب اندازه متن', '<button type="button" class="pill-btn" data-pref-size="sm" data-i18n="sizeSm">کوچک</button><button type="button" class="pill-btn" data-pref-size="md" data-i18n="sizeMd">متوسط</button><button type="button" class="pill-btn" data-pref-size="lg" data-i18n="sizeLg">بزرگ</button><button type="button" class="pill-btn" data-pref-size="xl" data-i18n="sizeXl">خیلی بزرگ</button>')}
        </div>
      </div>
      <div id="dlg-time" class="dlg-panel stack" role="tabpanel">
        <div id="prefTimePreview" class="pref-time-preview" aria-live="polite">
          <div class="pref-preview-top">
            <strong id="prefPreviewClock" class="pref-preview-clock tabular-clock notranslate">--:--:--</strong>
            <span id="prefPreviewBadge" class="pref-sync-badge">API</span>
          </div>
          <div id="prefPreviewDates" class="pref-preview-dates muted"></div>
        </div>
        <div class="pref-row">
          <span class="field-label" data-i18n="dlgTimeMode">🕒 منطقه زمانی و منبع ساعت</span>
          ${segPillBar('انتخاب منطقه زمانی ساعت', '<button type="button" class="pill-btn" data-pref-time="tehran" data-i18n="timeTehran">تهران</button><button type="button" class="pill-btn" data-pref-time="system" data-i18n="timeSystem">زمان سیستم</button><button type="button" class="pill-btn" data-pref-time="utc" data-i18n="timeUtc">جهانی UTC</button>')}
          <small id="prefTimeHint" class="muted pref-time-hint"></small>
        </div>
        <div class="pref-row">
          <span class="field-label" data-i18n="dlgCalMode">📅 نمایش تاریخ در صفحه</span>
          ${segPillBar('انتخاب تقویم', '<button type="button" class="pill-btn" data-pref-cal="both" data-i18n="calBoth">شمسی و میلادی</button><button type="button" class="pill-btn" data-pref-cal="jalali" data-i18n="calJalali">فقط شمسی</button><button type="button" class="pill-btn" data-pref-cal="gregorian" data-i18n="calGregorian">فقط میلادی</button>')}
        </div>
        <div class="pref-row">
          <span class="field-label" data-i18n="dlgClockFmt">⏱ فرمت ساعت</span>
          ${segPillBar('فرمت ساعت', '<button type="button" class="pill-btn" data-pref-clockfmt="24h" data-i18n="clock24h">۲۴ ساعته</button><button type="button" class="pill-btn" data-pref-clockfmt="12h" data-i18n="clock12h">۱۲ ساعته</button>')}
        </div>
      </div>
      <div class="m3-dialog-actions">
        <button type="button" id="resetDisplayPrefs" class="btn btn-outline btn-sm" data-i18n="dlgReset">بازنشانی پیش‌فرض</button>
        <button type="button" class="btn btn-primary btn-sm" data-close-dialog="displayDialog" data-i18n="dlgSave">تأیید و ذخیره</button>
      </div>
    </div>
  </dialog>`;
}