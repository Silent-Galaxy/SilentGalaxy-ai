(() => {
  'use strict';

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => ctx.querySelectorAll(sel);

  const DEFAULT_FONT = 'bnazanin';
  const VALID_FONTS = new Set([
    'bnazanin', 'vazirmatn', 'sahel', 'estedad', 'shabnam', 'samim', 'mikhak',
    'parastoo', 'gandom', 'nahid', 'yekan', 'roya', 'mitra', 'readex',
    'markazi', 'changa', 'lalezar', 'system', 'inter', 'jetbrains',
  ]);

  const EN_DICT = {
    fontDefaultBadge: 'Default', fontSample: 'Readable text · Abc 123', fontScrollHint: '20 fonts · Scroll',
    fontBnazanin: 'B Nazanin', fontBnazaninDesc: 'Classic & formal', fontVazirmatn: 'Vazirmatn', fontVazirmatnDesc: 'Modern & legible',
    fontSahel: 'Sahel', fontSahelDesc: 'Soft & friendly', fontEstedad: 'Estedad', fontEstedadDesc: 'Clean geometric',
    fontShabnam: 'Shabnam', fontShabnamDesc: 'Light & balanced', fontSamim: 'Samim', fontSamimDesc: 'Rounded & smooth',
    fontMikhak: 'Mikhak', fontMikhakDesc: 'Modern calligraphic', fontParastoo: 'Parastoo', fontParastooDesc: 'Book & literary',
    fontGandom: 'Gandom', fontGandomDesc: 'Warm & balanced', fontNahid: 'Nahid', fontNahidDesc: 'Uniform & crisp',
    fontYekan: 'Yekan', fontYekanDesc: 'Geometric UI', fontRoya: 'Roya', fontRoyaDesc: 'Soft long-read',
    fontMitra: 'Mitra', fontMitraDesc: 'Traditional book', fontReadex: 'Readex Pro', fontReadexDesc: 'Wide & ultra-clear',
    fontMarkazi: 'Markazi Text', fontMarkaziDesc: 'Refined editorial', fontChanga: 'Changa', fontChangaDesc: 'Sleek geometric',
    fontLalezar: 'Lalezar', fontLalezarDesc: 'Bold display', fontSystem: 'System', fontSystemDesc: 'Fast OS native',
    fontInter: 'Inter', fontInterDesc: 'Modern Latin UI', fontJetbrains: 'JetBrains Mono', fontJetbrainsDesc: 'Monospace code',
  };

  const FONT_URLS = {
    vazirmatn: ['https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/Vazirmatn-font-face.css', 'https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;600;700;800&display=swap', 'https://cdn.fontcdn.ir/Font/Persian/Vazir/Vazir.css'],
    sahel: ['https://cdn.jsdelivr.net/gh/rastikerdar/sahel-font@v3.4.0/dist/font-face.css', 'https://cdn.fontcdn.ir/Font/Persian/Sahel/Sahel.css'],
    estedad: ['https://cdn.jsdelivr.net/npm/next-persian-fonts@1.5.0/css/estedad.css', 'https://v2.fontapi.ir/css/estedad:400,600,700,800?d=swap'],
    shabnam: ['https://cdn.jsdelivr.net/gh/rastikerdar/shabnam-font@v5.0.1/dist/font-face.css', 'https://cdn.fontcdn.ir/Font/Persian/Shabnam/Shabnam.css'],
    samim: ['https://cdn.jsdelivr.net/gh/rastikerdar/samim-font@v4.0.5/dist/font-face.css', 'https://cdn.fontcdn.ir/Font/Persian/Samim/Samim.css'],
    mikhak: ['https://cdn.jsdelivr.net/npm/next-persian-fonts@1.5.0/css/mikhak.css', 'https://v2.fontapi.ir/css/mikhak:400,600,700?d=swap'],
    parastoo: ['https://cdn.jsdelivr.net/npm/parastoo-font@2.0.1/dist/font-face.min.css', 'https://cdn.fontcdn.ir/Font/Persian/Parastoo/Parastoo.css'],
    gandom: ['https://cdn.jsdelivr.net/gh/rastikerdar/gandom-font/dist/font-face.css', 'https://v2.fontapi.ir/css/gandom:400,700?d=swap'],
    nahid: ['https://cdn.jsdelivr.net/gh/rastikerdar/nahid-font@v0.3.0/dist/font-face.css', 'https://v2.fontapi.ir/css/nahid:400?d=swap'],
    yekan: ['https://cdn.fontcdn.ir/Font/Persian/Yekan/Yekan.css', 'https://v2.fontapi.ir/css/yekan:400,700?d=swap'],
    roya: ['https://v2.fontapi.ir/css/roya:400,700?d=swap'],
    mitra: ['https://cdn.fontcdn.ir/Font/Persian/Mitra/Mitra.css', 'https://v2.fontapi.ir/css/mitra:400,700?d=swap'],
    readex: ['https://fonts.googleapis.com/css2?family=Readex+Pro:wght@400;600;700&display=swap', 'https://v2.fontapi.ir/css/readex-pro:400,600,700?d=swap'],
    markazi: ['https://fonts.googleapis.com/css2?family=Markazi+Text:wght@400;600;700&display=swap', 'https://v2.fontapi.ir/css/markazi-text:400,600,700?d=swap'],
    changa: ['https://fonts.googleapis.com/css2?family=Changa:wght@400;600;700&display=swap', 'https://v2.fontapi.ir/css/changa:400,600,700?d=swap'],
    lalezar: ['https://fonts.googleapis.com/css2?family=Lalezar&display=swap', 'https://v2.fontapi.ir/css/lalezar:400?d=swap'],
    inter: ['https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap', 'https://v2.fontapi.ir/css/inter:400,600,700?d=swap'],
    jetbrains: ['https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&display=swap'],
  };
  const loadedFonts = new Set();
  const loadingFonts = new Set();
  const ensureWebFont = (font) => {
    const urls = FONT_URLS[font];
    if (!urls?.length || loadedFonts.has(font) || loadingFonts.has(font)) return;
    if ($(`link[data-font-sheet="${font}"]`)) { loadedFonts.add(font); return; }
    loadingFonts.add(font);
    const tryLoad = (idx) => {
      const href = urls[idx];
      if (!href) { loadingFonts.delete(font); return; }
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.media = 'print';
      link.href = href;
      link.dataset.fontSheet = font;
      let done = false;
      const fail = () => { if (done) return; done = true; clearTimeout(t); link.remove(); tryLoad(idx + 1); };
      const t = setTimeout(fail, 4500);
      link.onload = () => { if (done) return; done = true; clearTimeout(t); link.media = 'all'; loadingFonts.delete(font); loadedFonts.add(font); };
      link.onerror = fail;
      document.head.appendChild(link);
    };
    tryLoad(0);
  };
  let fontObserver = null;
  const observeFontCards = () => {
    const box = $('#fontScrollBox');
    if (!box) return;
    Array.from($$('.font-card[data-pref-font]', box)).slice(0, 6).forEach((c) => ensureWebFont(c.dataset.prefFont));
    if (!('IntersectionObserver' in window)) { Object.keys(FONT_URLS).forEach((f) => ensureWebFont(f)); return; }
    if (fontObserver) return;
    fontObserver = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        ensureWebFont(en.target.dataset.prefFont);
        fontObserver.unobserve(en.target);
      });
    }, { root: box, rootMargin: '160px 0px' });
    $$('.font-card[data-pref-font]', box).forEach((c) => fontObserver.observe(c));
  };
  const scrollToActiveFont = (smooth = false) => {
    const active = $('#fontScrollBox .font-card.active');
    if (active) active.scrollIntoView({ block: 'nearest', behavior: smooth ? 'smooth' : 'auto' });
  };

  window.SG_FONTS = {
    DEFAULT_FONT,
    VALID_FONTS,
    FONT_URLS,
    EN_DICT,
    ensureWebFont,
    observeFontCards,
    scrollToActiveFont,
  };
})();