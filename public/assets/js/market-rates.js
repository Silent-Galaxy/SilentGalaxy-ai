(() => {
  'use strict';

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => ctx.querySelectorAll(sel);
  const dock = $('#marketDock');
  if (!dock) return;

  const REFRESH_INTERVAL_MS = 90_000;
  const FETCH_TIMEOUT_MS = 15_000;
  const getLang = () => window.SG_UI?.getLang?.() || (localStorage.getItem('sg_ui_lang') === 'en' ? 'en' : 'fa');

  let metalUnit = localStorage.getItem('sg_metal_unit') === 'gram' ? 'gram' : 'mg';
  let cryptoExpanded = false;
  let inFlight = false;
  let snapshot = (() => {
    try {
      const raw = $('#sgInitialMarketData')?.textContent || '{}';
      return JSON.parse(raw);
    } catch { return {}; }
  })();


  const fmtNum = (val, maxFrac = 0) => (val === null || val === undefined || !Number.isFinite(val))
    ? '---'
    : new Intl.NumberFormat(getLang() === 'en' ? 'en-US' : 'fa-IR', { maximumFractionDigits: maxFrac }).format(val);

  const fmtUsd = (val) => {
    if (val === null || val === undefined || !Number.isFinite(val)) return '---';
    const minFrac = val >= 1 && val < 100 ? 2 : 0;
    const maxFrac = val >= 100 ? 0 : val >= 1 ? 2 : 4;
    return `$${new Intl.NumberFormat('en-US', { minimumFractionDigits: minFrac, maximumFractionDigits: maxFrac }).format(val)}`;
  };

  const setText = (sel, text) => { const el = $(sel, dock); if (el) el.textContent = text; };
  const setCopy = (sel, rawVal) => {
    const el = $(sel, dock);
    if (!el) return;
    if (rawVal !== null && rawVal !== undefined && Number.isFinite(rawVal)) el.dataset.copy = String(rawVal);
    else delete el.dataset.copy;
  };
  const setChange = (sel, pct, frac) => {
    const el = $(sel, dock);
    if (!el) return;
    el.classList.remove('is-up', 'is-down', 'hidden');
    if (pct === null || pct === undefined || !Number.isFinite(pct)) return el.classList.add('hidden');
    el.classList.add(pct >= 0 ? 'is-up' : 'is-down');
    el.textContent = `${pct >= 0 ? '▲' : '▼'} ${Math.abs(pct).toFixed(frac)}%`;
  };

  const formatRelTime = (ts) => {
    if (!ts) return '';
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    const isEn = getLang() === 'en';
    if (diffSec < 45) return isEn ? '· Just now' : '· هم‌اکنون';
    if (diffSec < 3600) return isEn ? `· ${Math.floor(diffSec / 60)}m ago` : `· ${fmtNum(Math.floor(diffSec / 60))} دقیقه پیش`;
    return isEn ? `· ${Math.floor(diffSec / 3600)}h ago` : `· ${fmtNum(Math.floor(diffSec / 3600))} ساعت پیش`;
  };


  const render = () => {
    const isEn = getLang() === 'en';
    const toman = isEn ? 'Toman' : 'تومان';
    const tShort = isEn ? 'T' : 'ت';
    const rial = isEn ? 'Rial' : 'ریال';
    const keysLbl = isEn ? 'keys' : 'کلید';
    const slotsLbl = isEn ? 'slots' : 'ظرفیت';

    const items = snapshot.crypto?.items || [];
    const usdtToman = items.find((c) => c.id === 'usdt')?.priceToman ?? null;
    const ds = snapshot.dragonSteam || {};
    const tf = snapshot.tf2Crypto || {};

    setText('#mktDsBuy', ds.buyToman ? `${fmtNum(ds.buyToman)} ${toman}` : '---');
    setCopy('#mktDsBuy', ds.buyToman);
    setText('#mktDsSell', ds.sellToman ? `${fmtNum(ds.sellToman)} ${toman}` : '---');
    setCopy('#mktDsSell', ds.sellToman);
    const tkr = $('#marketTickerBar');
    if (tkr) {
      const setT = (id, v) => { const el = $(id, tkr); if (el) el.textContent = v; };
      const setTC = (id, pct) => {
        const el = $(id, tkr); if (!el) return;
        el.classList.remove('is-up', 'is-down', 'hidden');
        if (pct === null || pct === undefined || !Number.isFinite(pct)) return el.classList.add('hidden');
        el.classList.add(pct >= 0 ? 'is-up' : 'is-down');
        el.textContent = `${pct >= 0 ? '▲' : '▼'}${Math.abs(pct).toFixed(2)}%`;
      };
      const btc = items.find((c) => c.id === 'btc'), usdt = items.find((c) => c.id === 'usdt'), ton = items.find((c) => c.id === 'ton');
      setT('#tkrKeyToman', ds.buyToman ? fmtNum(ds.buyToman) : '---');
      setT('#tkrGold', snapshot.gold?.pricePerMgToman ? fmtNum(snapshot.gold.pricePerMgToman) : '---');
      setTC('#tkrGoldChg', snapshot.gold?.changePct);
      setT('#tkrSilver', snapshot.silver?.pricePerMgToman ? fmtNum(snapshot.silver.pricePerMgToman) : '---');
      setTC('#tkrSilverChg', snapshot.silver?.changePct);
      setT('#tkrUsdt', usdt?.priceToman ? fmtNum(usdt.priceToman) : fmtUsd(usdt?.priceUsd));
      setTC('#tkrUsdtChg', usdt?.change24h);
      setT('#tkrBtc', fmtUsd(btc?.priceUsd));
      setTC('#tkrBtcChg', btc?.change24h);
      setT('#tkrTon', fmtUsd(ton?.priceUsd));
      setTC('#tkrTonChg', ton?.change24h);
      setT('#tkrKeyUsd', fmtUsd(tf.buyUsd));
    }

    const mult = metalUnit === 'gram' ? 1000 : 1;
    setText('#mktMetalUnitLabel', metalUnit === 'gram' ? (isEn ? '1 gram' : '۱ گرم') : (isEn ? '1 mg' : '۱ میلی‌گرم'));
    $$('.m3-market-unit-bar .pill-btn', dock).forEach((b) => b.classList.toggle('active', b.dataset.metalUnit === metalUnit));
    for (const [key, q] of [['Gold', snapshot.gold || {}], ['Silver', snapshot.silver || {}]]) {
      const rialVal = q.pricePerMgRial !== null && q.pricePerMgRial !== undefined ? Math.round(q.pricePerMgRial * mult) : null;
      const tomanVal = rialVal !== null ? Math.round(rialVal / 10) : (q.pricePerMgToman ? Math.round(q.pricePerMgToman * mult) : null);
      setChange(`#mkt${key}Chg`, q.changePct, 2);
      setText(`#mkt${key}Toman`, tomanVal ? `${fmtNum(tomanVal)} ${toman}` : '---');
      setCopy(`#mkt${key}Toman`, tomanVal);
      setText(`#mkt${key}Rial`, rialVal ? `${fmtNum(rialVal)} ${rial}` : '---');
    }
    const gm = snapshot.globalMetals || {};
    const setGlobalChip = (sel, val, txt) => {
      const el = $(sel, dock); if (!el) return;
      el.classList.toggle('hidden', !val);
      if (val) el.textContent = txt;
    };
    setGlobalChip('#mktXauOz', gm.goldOzUsd, `${isEn ? '🌍 Gold Oz:' : '🌍 انس طلا:'} \u2066${fmtUsd(gm.goldOzUsd)}\u2069`);
    setGlobalChip('#mktXagOz', gm.silverOzUsd, `${isEn ? '🥈 Silver Oz:' : '🥈 انس نقره:'} \u2066${fmtUsd(gm.silverOzUsd)}\u2069`);
    setGlobalChip('#mktUsdFree', snapshot.usdToman, `${isEn ? '💵 Free USD:' : '💵 دلار آزاد:'} \u2066${fmtNum(snapshot.usdToman)} ${tShort}\u2069`);
    $('#mktGlobalChips', dock)?.classList.toggle('hidden', !gm.goldOzUsd && !gm.silverOzUsd && !snapshot.usdToman);

    setText('#mktTfBuy', fmtUsd(tf.buyUsd));
    setCopy('#mktTfBuy', tf.buyUsd);
    setText('#mktTfBuyToman', tf.buyUsd && usdtToman ? `≈ ${fmtNum(Math.round(tf.buyUsd * usdtToman))} ${tShort}` : '');
    setText('#mktTfSell', fmtUsd(tf.sellUsd));
    setCopy('#mktTfSell', tf.sellUsd);
    setText('#mktTfSellToman', tf.sellUsd && usdtToman ? `≈ ${fmtNum(Math.round(tf.sellUsd * usdtToman))} ${tShort}` : '');
    setText('#mktTfStock', tf.stock !== null && tf.stock !== undefined ? `📦 ${fmtNum(tf.stock)} ${keysLbl}` : '📦 ---');
    setText('#mktTfSpace', tf.spaceLeft !== null && tf.spaceLeft !== undefined ? `📥 ${fmtNum(tf.spaceLeft)} ${slotsLbl}` : '');
    setText('#mktTfSpread', tf.buyUsd && tf.sellUsd ? `Spread: $${(tf.buyUsd - tf.sellUsd).toFixed(2)}` : '');

    const tiles = $$('.m3-crypto-tile[data-coin]', dock);
    tiles.forEach((tile, idx) => {
      const coin = items.find((c) => c.id === tile.dataset.coin);
      if (coin) {
        const nameEl = $('.m3-crypto-name', tile), mainEl = $('.m3-crypto-main', tile), subEl = $('.m3-crypto-sub', tile);
        if (nameEl) nameEl.textContent = isEn ? coin.nameEn : coin.nameFa;
        setChange($('.m3-market-chg', tile) ? `[data-coin="${coin.id}"] .m3-market-chg` : '', coin.change24h, 2);
        if (mainEl) {
          mainEl.textContent = coin.id === 'usdt' ? (coin.priceToman ? `${fmtNum(coin.priceToman)} ${toman}` : fmtUsd(coin.priceUsd)) : fmtUsd(coin.priceUsd);
          if (coin.id === 'usdt' && coin.priceToman) mainEl.dataset.copy = String(coin.priceToman);
          else if (coin.priceUsd) mainEl.dataset.copy = String(coin.priceUsd);
          else delete mainEl.dataset.copy;
        }
        if (subEl) {
          subEl.textContent = coin.id === 'usdt'
            ? (coin.bestBuyToman ? `${isEn ? 'Buy' : 'خرید'} ${fmtNum(coin.bestBuyToman)}` : '$1.00')
            : (coin.priceToman ? `${fmtNum(coin.priceToman)} ${tShort}` : '---');
        }
      }
    });

    const coinItems = snapshot.coins?.items || [];
    const coinTiles = $$('.m3-coin-tile', dock);
    coinTiles.forEach((tile) => {
      const coin = coinItems.find((c) => c.id === tile.dataset.coinId);
      if (!coin) return;
      const nameEl = $('.m3-crypto-name', tile), mainEl = $('.m3-crypto-main', tile);
      if (nameEl) nameEl.textContent = isEn ? coin.nameEn : coin.nameFa;
      setChange(`[data-coin-id="${coin.id}"] .m3-market-chg`, coin.change24h, 2);
      if (mainEl) {
        mainEl.textContent = coin.priceToman ? `${fmtNum(coin.priceToman)} ${toman}` : '---';
        if (coin.priceToman) mainEl.dataset.copy = String(coin.priceToman);
        else delete mainEl.dataset.copy;
      }
    });

    $('#marketCryptoWrap', dock)?.classList.toggle('hidden', !cryptoExpanded);
    const toggleBtn = $('#marketCryptoToggle', dock);
    if (toggleBtn) {
      const count = (coinTiles.length || 5) + (tiles.length || 6);
      toggleBtn.setAttribute('aria-expanded', String(cryptoExpanded));
      toggleBtn.textContent = cryptoExpanded
        ? (isEn ? 'Show less ▴' : 'نمایش کمتر ▴')
        : (isEn ? `Show more · Gold Coins, Tether & Crypto (+${count}) ▾` : `دیدن بیشتر · سکه طلا، تتر و ارزهای دیجیتال (+${fmtNum(count)}) ▾`);
    }

    const sections = [ds, tf, snapshot.gold, snapshot.silver, snapshot.coins, snapshot.crypto];
    const hasAnyData = sections.some((s) => s?.status && s.status !== 'unavailable');
    const status = inFlight && !snapshot.fetchedAt
      ? 'loading'
      : hasAnyData ? (sections.some((s) => s?.status === 'live') && !snapshot.stale ? 'live' : 'cached') : 'unavailable';
    const syncPill = $('#marketSyncPill', dock);
    if (syncPill) syncPill.dataset.status = status;
    const statusMap = {
      loading: isEn ? 'Loading...' : 'در حال دریافت...',
      live: isEn ? 'Live' : 'زنده',
      cached: isEn ? 'Cached' : 'کش',
      unavailable: isEn ? 'Unavailable' : 'در دسترس نیست',
    };
    setText('#marketSyncText', statusMap[status]);
    setText('#marketUpdatedText', formatRelTime(snapshot.fetchedAt));
    const refreshBtn = $('#marketRefreshBtn', dock);
    if (refreshBtn) {
      const lbl = isEn ? 'Refresh rates' : 'به‌روزرسانی نرخ‌ها';
      refreshBtn.title = lbl;
      refreshBtn.setAttribute('aria-label', lbl);
    }

    const dgSrc = isEn ? (snapshot.gold?.sourceEn || '') : (snapshot.gold?.sourceFa || '');
    if (dgSrc) setText('#mktDigikalaSource', `🏛️ ${dgSrc}`);
    const cSrc = snapshot.crypto?.source || 'Kifpool · Nobitex · Wallex · Bybit';
    setText('#mktCryptoSource', isEn ? `Crypto sources: ${cSrc}` : `منبع نرخ رمزارزها: ${cSrc}`);
    window.SG_MARKET_CHART?.sync?.();
  };

  const fetchRates = async (force = false) => {
    if (inFlight) return;
    inFlight = true;
    const refreshBtn = $('#marketRefreshBtn', dock);
    refreshBtn?.classList.add('is-spinning');
    if (refreshBtn) refreshBtn.disabled = true;
    render();

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
    try {
      const res = await fetch(force ? '/api/market-rates?refresh=1' : '/api/market-rates', { cache: 'no-store', signal: ctrl.signal });
      const payload = await res.json();
      if (payload?.ok && payload.data) {
        snapshot = payload.data;
        if (force) {
          const isEn = getLang() === 'en';
          window.SG_UI?.showSnackbar?.(payload.cacheHit
            ? (isEn ? 'Latest cached rates shown ✓' : 'جدیدترین نرخ کش‌شده نمایش داده شد ✓')
            : (isEn ? 'Market rates updated ✓' : 'نرخ‌های بازار به‌روزرسانی شد ✓'));
        }
      }
    } catch {
      if (force) window.SG_UI?.showSnackbar?.(getLang() === 'en' ? 'Failed to refresh market rates.' : 'خطا در دریافت نرخ‌های بازار.', true);
    } finally {
      clearTimeout(timer);
      inFlight = false;
      refreshBtn?.classList.remove('is-spinning');
      if (refreshBtn) refreshBtn.disabled = false;
      render();
    }
  };

  dock.addEventListener('click', async (e) => {
    const unitBtn = e.target.closest?.('[data-metal-unit]');
    if (unitBtn) {
      metalUnit = unitBtn.dataset.metalUnit === 'gram' ? 'gram' : 'mg';
      localStorage.setItem('sg_metal_unit', metalUnit);
      render();
      window.SG_UI?.syncAllPillBars?.(true);
      return;
    }
    if (e.target.closest?.('#marketRefreshBtn')) { fetchRates(true); return; }
    if (e.target.closest?.('#marketCryptoToggle')) {
      cryptoExpanded = !cryptoExpanded;
      render();
      if (cryptoExpanded) $$('.m3-crypto-tile', dock).forEach((tile, idx) => window.SG_MOTION?.pulseReveal?.(tile, idx * 45));
      window.SG_MOTION?.refresh?.(dock);
      return;
    }
    if (e.target.closest?.('a')) return;
    const copyEl = e.target.closest?.('[data-copy]');
    if (copyEl?.dataset.copy) {
      try {
        await navigator.clipboard?.writeText?.(copyEl.dataset.copy);
        window.SG_UI?.showSnackbar?.(getLang() === 'en' ? `Copied: ${copyEl.dataset.copy} ✓` : `کپی شد: ${copyEl.dataset.copy} ✓`);
      } catch {}
    }
  });

  document.addEventListener('click', (e) => {
    const chartBtn = e.target.closest?.('[data-open-chart]');
    if (chartBtn) window.SG_MARKET_CHART?.open?.(chartBtn.dataset.openChart, snapshot);
  });
  window.addEventListener('sg-prefs-change', () => { render(); requestAnimationFrame(() => window.SG_UI?.syncAllPillBars?.(false)); });

  window.SG_MARKET = { sync: render, refresh: () => fetchRates(true) };
  render();
  if (!snapshot.fetchedAt || snapshot.stale) fetchRates(false);
  setInterval(() => { if (!document.hidden) fetchRates(false); }, REFRESH_INTERVAL_MS);
  setInterval(() => setText('#marketUpdatedText', formatRelTime(snapshot.fetchedAt)), 15_000);
})();