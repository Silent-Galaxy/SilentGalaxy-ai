import { e } from './html';

export const DEFAULT_FONT_ID = 'bnazanin';

export interface FontOption {
  readonly id: string;
  readonly nameKey: string;
  readonly name: string;
  readonly descKey: string;
  readonly desc: string;
  readonly badge?: boolean;
}

export const FONT_OPTIONS: readonly FontOption[] = [
  { id: 'bnazanin', nameKey: 'fontBnazanin', name: 'بی نازنین', descKey: 'fontBnazaninDesc', desc: 'کلاسیک، رسمی و خوانا', badge: true },
  { id: 'vazirmatn', nameKey: 'fontVazirmatn', name: 'وزیرمتن', descKey: 'fontVazirmatnDesc', desc: 'مدرن و استاندارد وب' },
  { id: 'sahel', nameKey: 'fontSahel', name: 'ساحل', descKey: 'fontSahelDesc', desc: 'نرم، صمیمی و چشم‌نواز' },
  { id: 'estedad', nameKey: 'fontEstedad', name: 'استعداد', descKey: 'fontEstedadDesc', desc: 'مهندسی، تمیز و مدرن' },
  { id: 'shabnam', nameKey: 'fontShabnam', name: 'شبنم', descKey: 'fontShabnamDesc', desc: 'سبک، ساده و یکدست' },
  { id: 'samim', nameKey: 'fontSamim', name: 'صمیم', descKey: 'fontSamimDesc', desc: 'گرد، روان و خوانا' },
  { id: 'mikhak', nameKey: 'fontMikhak', name: 'میخک', descKey: 'fontMikhakDesc', desc: 'خوش‌دست و نیمه‌دست‌خط' },
  { id: 'parastoo', nameKey: 'fontParastoo', name: 'پرستو', descKey: 'fontParastooDesc', desc: 'ادبی، کتابی و باوقار' },
  { id: 'gandom', nameKey: 'fontGandom', name: 'گندم', descKey: 'fontGandomDesc', desc: 'گرم و خوش‌فرم' },
  { id: 'nahid', nameKey: 'fontNahid', name: 'ناهید', descKey: 'fontNahidDesc', desc: 'یکنواخت و متعادل' },
  { id: 'yekan', nameKey: 'fontYekan', name: 'یکان', descKey: 'fontYekanDesc', desc: 'هندسی و رابط کاربری' },
  { id: 'roya', nameKey: 'fontRoya', name: 'رویا', descKey: 'fontRoyaDesc', desc: 'نرم برای مطالعه طولانی' },
  { id: 'mitra', nameKey: 'fontMitra', name: 'میترا', descKey: 'fontMitraDesc', desc: 'کتابی و سنتی فارسی' },
  { id: 'readex', nameKey: 'fontReadex', name: 'Readex Pro', descKey: 'fontReadexDesc', desc: 'باز و فوق‌العاده خوانا' },
  { id: 'markazi', nameKey: 'fontMarkazi', name: 'Markazi Text', descKey: 'fontMarkaziDesc', desc: 'متین و کلاسیک مدرن' },
  { id: 'changa', nameKey: 'fontChanga', name: 'Changa', descKey: 'fontChangaDesc', desc: 'هندسی، کشیده و شیک' },
  { id: 'lalezar', nameKey: 'fontLalezar', name: 'لاله‌زار', descKey: 'fontLalezarDesc', desc: 'نمایشی، ضخیم و متمایز' },
  { id: 'system', nameKey: 'fontSystem', name: 'سیستم', descKey: 'fontSystemDesc', desc: 'سریع و بومی دستگاه' },
  { id: 'inter', nameKey: 'fontInter', name: 'Inter', descKey: 'fontInterDesc', desc: 'لاتین مدرن و مینیمال' },
  { id: 'jetbrains', nameKey: 'fontJetbrains', name: 'JetBrains Mono', descKey: 'fontJetbrainsDesc', desc: 'تک‌عرض ویژه کدنویسی' },
];

export function renderFontHeadAssets(): string {
  return `<link rel="stylesheet" href="/assets/css/fonts.css?v=1">
  <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
  <link rel="preload" as="font" type="font/woff2" href="https://cdn.jsdelivr.net/gh/rahatool/persian-fonts@development/Nazanin.regular.woff2" crossorigin>`;
}

export function renderFontScripts(): string {
  return '<script src="/assets/js/fonts.js?v=1" defer></script>';
}

export function renderFontPicker(): string {
  const cards = FONT_OPTIONS.map((f) => `
          <button type="button" class="font-card" data-pref-font="${e(f.id)}">
            <div class="font-card-head">
              <span class="font-card-name" data-i18n="${e(f.nameKey)}">${e(f.name)}</span>
              ${f.badge ? '<span class="font-badge" data-i18n="fontDefaultBadge">پیش‌فرض</span>' : ''}
            </div>
            <span class="font-card-desc" data-i18n="${e(f.descKey)}">${e(f.desc)}</span>
            <span class="font-card-sample" data-i18n="fontSample">متن نمونه خوانا · Abc 123</span>
          </button>`).join('');

  return `
      <div class="pref-row">
        <div class="pref-head">
          <span class="field-label" data-i18n="dlgFont">انتخاب قلم (فونت)</span>
          <span class="font-count-pill" data-i18n="fontScrollHint">${FONT_OPTIONS.length} فونت · اسکرول کنید</span>
        </div>
        <div id="fontScrollBox" class="font-scroll-box" role="radiogroup" aria-label="انتخاب قلم">${cards}
        </div>
      </div>`;
}