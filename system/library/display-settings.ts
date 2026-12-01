import { DEFAULT_FONT_ID, renderFontPicker } from './fonts';
import { e } from './html';

export const DISPLAY_DEFAULTS = {
  theme: 'dark',
  accent: 'cyan',
  font: DEFAULT_FONT_ID,
  size: 'xl',
  timeMode: 'tehran',
  clockFormat: '24h',
  calendarMode: 'both',
  motionLevel: 'full',
  ambientMode: 'orbit',
  ambientSpeed: 1,
  showMarket: '1',
  showTicker: '0',
  showClock: '1',
  showStats: '1',
} as const;

const segPillBar = (ariaLabel: string, buttons: string): string =>
  `<div class="pill-bar full-width tonal" role="group" aria-label="${e(ariaLabel)}"><span class="pill-indicator" aria-hidden="true"></span>${buttons}</div>`;

export function renderDisplayHeadAssets(): string {
  return '<link rel="stylesheet" href="/assets/css/display-settings.css?v=9">';
}

export function renderDisplayScripts(): string {
  return '<script src="/assets/js/display-settings.js?v=9" defer></script>';
}

export function renderDisplayFouchGuard(): string {
  return `<script>(function(){try{var r=document.documentElement,p=JSON.parse(localStorage.getItem('sg_prefs')||'{}'),l=localStorage.getItem('sg_ui_lang');if(p.theme){r.setAttribute('data-theme',p.theme);r.classList.toggle('light',p.theme==='light');r.classList.toggle('dim',p.theme==='dim');}if(p.accent)r.setAttribute('data-accent',p.accent);var fn=p.font&&((!p.v&&p.font==='system')||((!p.v||p.v<5)&&p.font==='bnazanin')?'${DEFAULT_FONT_ID}':p.font);if(fn)r.setAttribute('data-font',fn);var sz=(!p.v||p.v<3)&&p.size==='md'?'xl':p.size;if(sz)r.setAttribute('data-size',sz);if(p.ambientMode)r.setAttribute('data-ambient',p.ambientMode);if(p.showMarket)r.setAttribute('data-show-market',p.showMarket);r.setAttribute('data-show-ticker',p.v>=4&&p.showTicker?p.showTicker:'0');if(p.showClock)r.setAttribute('data-show-clock',p.showClock);if(p.showStats)r.setAttribute('data-show-stats',p.showStats);var ml=p.motionLevel==='calm'?'full':p.motionLevel;if(ml)r.setAttribute('data-motion',ml);if(l==='en'){r.lang='en';r.dir='ltr';}}catch(e){}})();</script>`;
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
        <button type="button" class="pill-btn" data-dlg-tab="dlg-motion" role="tab" data-i18n="dlgTabMotion">✨ حرکت و هاله</button>
        <button type="button" class="pill-btn" data-dlg-tab="dlg-sections" role="tab" data-i18n="dlgTabSections">🧩 بخش‌ها</button>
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
      <div id="dlg-motion" class="dlg-panel stack" role="tabpanel">
        <div id="motionLiveBox" class="pref-time-preview motion-preview-stage" aria-live="polite">
          <div id="motionLiveOrb" class="motion-live-orb" aria-hidden="true"></div>
          <div class="pref-preview-top">
            <strong id="prefMotionTitle" data-i18n="dlgMotionPreviewTitle">✨ پیش‌نمایش زنده افکت محیطی</strong>
            <span id="prefMotionBadge" class="pref-sync-badge">🌀 چرخشی · 1.0×</span>
          </div>
          <small id="prefMotionHint" class="muted pref-time-hint">روی موبایل و هنگام بی‌تحرکی موس دور صفحه می‌چرخد؛ با حرکت موس دنبال دست شما می‌آید.</small>
        </div>
        <div class="pref-row">
          <span class="field-label" data-i18n="dlgMotionLevel">انیمیشن‌های سایت</span>
          ${segPillBar('وضعیت انیمیشن‌ها', '<button type="button" class="pill-btn" data-pref-motion="full" data-i18n="motionFull">✨ روشن</button><button type="button" class="pill-btn" data-pref-motion="off" data-i18n="motionOff">🛑 بدون حرکت</button>')}
        </div>
        <div class="pref-row" id="ambientModeRow">
          <span class="field-label" data-i18n="dlgAmbientMode">نحوه حرکت هاله و نور دور سایت</span>
          ${segPillBar('الگوی حرکت هاله', '<button type="button" class="pill-btn" data-pref-ambient="orbit" data-i18n="ambientOrbit">🌀 چرخشی</button><button type="button" class="pill-btn" data-pref-ambient="breathe" data-i18n="ambientBreathe">🫧 نفس‌کش</button><button type="button" class="pill-btn" data-pref-ambient="wave" data-i18n="ambientWave">🌊 موجی</button><button type="button" class="pill-btn" data-pref-ambient="random" data-i18n="ambientRandom">✨ تصادفی</button><button type="button" class="pill-btn" data-pref-ambient="off" data-i18n="ambientOff">⏸ متوقف</button>')}
        </div>
        <label class="pref-slider" id="ambientSpeedRow">
          <span class="pref-head"><span data-i18n="dlgAmbientSpeed">سرعت حرکت هاله</span><strong id="ambientSpeedVal" class="notranslate">1.0×</strong></span>
          <input type="range" id="ambientSpeedRange" class="m3-slider" min="0.4" max="2.2" step="0.2" value="1">
        </label>
      </div>
      <div id="dlg-sections" class="dlg-panel stack" role="tabpanel">
        <div class="pref-row">
          <span class="field-label" data-i18n="dlgShowMarket">📊 نرخ‌های لحظه‌ای بازار و کلید</span>
          ${segPillBar('نمایش بخش بازار', '<button type="button" class="pill-btn" data-pref-show-market="1" data-i18n="secShow">نمایش</button><button type="button" class="pill-btn" data-pref-show-market="0" data-i18n="secHide">مخفی</button>')}
        </div>
        <div class="pref-row">
          <span class="field-label" data-i18n="dlgShowTicker">📈 نوار قیمت زنده (پیش‌فرض مخفی)</span>
          ${segPillBar('نمایش نوار قیمت', '<button type="button" class="pill-btn" data-pref-show-ticker="1" data-i18n="secShow">نمایش</button><button type="button" class="pill-btn" data-pref-show-ticker="0" data-i18n="secHide">مخفی</button>')}
        </div>
        <div class="pref-row">
          <span class="field-label" data-i18n="dlgShowClock">🕒 ساعت و تقویم زنده</span>
          ${segPillBar('نمایش ساعت و تقویم', '<button type="button" class="pill-btn" data-pref-show-clock="1" data-i18n="secShow">نمایش</button><button type="button" class="pill-btn" data-pref-show-clock="0" data-i18n="secHide">مخفی</button>')}
        </div>
        <div class="pref-row">
          <span class="field-label" data-i18n="dlgShowStats">📡 نوار آمار بازدید زنده</span>
          ${segPillBar('نمایش آمار بازدید', '<button type="button" class="pill-btn" data-pref-show-stats="1" data-i18n="secShow">نمایش</button><button type="button" class="pill-btn" data-pref-show-stats="0" data-i18n="secHide">مخفی</button>')}
        </div>
      </div>
      <div class="m3-dialog-actions">
        <button type="button" id="resetDisplayPrefs" class="btn btn-outline btn-sm" data-i18n="dlgReset">بازنشانی پیش‌فرض</button>
        <button type="button" class="btn btn-primary btn-sm" data-close-dialog="displayDialog" data-i18n="dlgSave">تأیید و ذخیره</button>
      </div>
    </div>
  </dialog>`;
}