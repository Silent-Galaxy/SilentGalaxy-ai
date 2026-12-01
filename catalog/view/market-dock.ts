import { e } from '../../system/library/html';
import { pillBar } from '../../system/library/layout';
import type { MarketSnapshot } from '../../system/library/market-rates';
import { catalogLang } from '../language/fa';

const fmtFa = (val: number | null | undefined, maxFrac = 0): string =>
  val === null || val === undefined || !Number.isFinite(val)
    ? '---'
    : new Intl.NumberFormat('fa-IR', { maximumFractionDigits: maxFrac }).format(val);

const fmtUsdSsr = (val: number | null | undefined): string => {
  if (val === null || val === undefined || !Number.isFinite(val)) return '---';
  const frac = val >= 100 ? 0 : val >= 1 ? 2 : 4;
  return `$${new Intl.NumberFormat('en-US', { minimumFractionDigits: val < 100 && val >= 1 ? 2 : 0, maximumFractionDigits: frac }).format(val)}`;
};

const fmtChg = (pct: number | null, frac: number): { cls: string; txt: string } =>
  pct === null || !Number.isFinite(pct)
    ? { cls: ' hidden', txt: '' }
    : { cls: pct >= 0 ? ' is-up' : ' is-down', txt: `${pct >= 0 ? '▲' : '▼'} ${Math.abs(pct).toFixed(frac)}%` };

export function renderMarketSection(market: MarketSnapshot): string {
  const m = catalogLang.market;
  const usdt = market.crypto.items.find((c) => c.id === 'usdt');
  const btc = market.crypto.items.find((c) => c.id === 'btc');
  const ton = market.crypto.items.find((c) => c.id === 'ton');
  const usdtToman = usdt?.priceToman ?? null;
  const { dragonSteam: ds, tf2Crypto: tf, gold, silver, globalMetals: gm } = market;
  const tkrChg = (pct: number | null | undefined) => {
    const c = fmtChg(pct ?? null, 2);
    return { cls: c.cls, txt: c.txt.replace(/^([▲▼])\s+/, '$1') };
  };
  const goldChg = tkrChg(gold.changePct), silverChg = tkrChg(silver.changePct);
  const usdtChg = tkrChg(usdt?.change24h), btcChg = tkrChg(btc?.change24h), tonChg = tkrChg(ton?.change24h);
  const tfBuyToman = tf.buyUsd && usdtToman ? Math.round(tf.buyUsd * usdtToman) : null;
  const tfSellToman = tf.sellUsd && usdtToman ? Math.round(tf.sellUsd * usdtToman) : null;
  const safeSnapshot = JSON.stringify(market).replace(/</g, '\\u003c');
  const unitBtns = `<button type="button" class="pill-btn active" data-metal-unit="mg" data-i18n="marketUnitMg">${e(m.unitMg)}</button><button type="button" class="pill-btn" data-metal-unit="gram" data-i18n="marketUnitGram">${e(m.unitGram)}</button>`;
  const metals = [
    { key: 'Gold', chart: 'gold', lblKey: 'marketGoldLbl', lbl: m.dgGoldLbl, visitKey: 'marketGoldVisit', visit: m.dgGoldVisit, q: gold },
    { key: 'Silver', chart: 'silver', lblKey: 'marketSilverLbl', lbl: m.dgSilverLbl, visitKey: 'marketSilverVisit', visit: m.dgSilverVisit, q: silver },
  ] as const;

  return `
      <div id="marketTickerBar" class="m3-ticker-bar full-span" aria-label="نوار قیمت زنده">
        <span class="m3-ticker-badge">📡 <span data-i18n="marketTickerTitle">نوار قیمت</span></span>
        <div class="m3-ticker-track">
          <button type="button" class="m3-ticker-chip" data-open-chart="key_toman"><span>🔑</span><strong id="tkrKeyToman" class="notranslate">${ds.buyToman ? fmtFa(ds.buyToman) : '---'}</strong></button>
          <button type="button" class="m3-ticker-chip" data-open-chart="gold"><span>🪙</span><strong id="tkrGold" class="notranslate">${gold.pricePerMgToman ? fmtFa(gold.pricePerMgToman) : '---'}</strong><span id="tkrGoldChg" class="m3-tkr-chg${goldChg.cls}">${goldChg.txt}</span></button>
          <button type="button" class="m3-ticker-chip" data-open-chart="silver"><span>🥈</span><strong id="tkrSilver" class="notranslate">${silver.pricePerMgToman ? fmtFa(silver.pricePerMgToman) : '---'}</strong><span id="tkrSilverChg" class="m3-tkr-chg${silverChg.cls}">${silverChg.txt}</span></button>
          <button type="button" class="m3-ticker-chip" data-open-chart="usdt"><span>💵 USDT</span><strong id="tkrUsdt" class="notranslate">${usdt?.priceToman ? fmtFa(usdt.priceToman) : '---'}</strong><span id="tkrUsdtChg" class="m3-tkr-chg${usdtChg.cls}">${usdtChg.txt}</span></button>
          <button type="button" class="m3-ticker-chip" data-open-chart="btc"><span lang="en">₿ BTC</span><strong id="tkrBtc" class="notranslate" lang="en" dir="ltr">${fmtUsdSsr(btc?.priceUsd)}</strong><span id="tkrBtcChg" class="m3-tkr-chg${btcChg.cls}">${btcChg.txt}</span></button>
          <button type="button" class="m3-ticker-chip" data-open-chart="ton"><span lang="en">💎 TON</span><strong id="tkrTon" class="notranslate" lang="en" dir="ltr">${fmtUsdSsr(ton?.priceUsd)}</strong><span id="tkrTonChg" class="m3-tkr-chg${tonChg.cls}">${tonChg.txt}</span></button>
          <a href="${e(tf.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="m3-ticker-chip m3-ticker-link"><span>💎 TF2 $</span><strong id="tkrKeyUsd" class="notranslate" lang="en" dir="ltr">${fmtUsdSsr(tf.buyUsd)}</strong></a>
        </div>
      </div>
      <div id="marketDock" class="m3-market-dock full-span" aria-label="${e(m.title)}">
        <div class="m3-market-head">
          <div class="m3-market-title-wrap">
            <span class="m3-market-title">📊 <span data-i18n="marketTitle">${e(m.title)}</span></span>
            <span id="marketSyncPill" class="m3-market-sync-pill" data-status="${market.fetchedAt ? (market.stale ? 'cached' : 'live') : 'loading'}">
              <span class="m3-market-dot" aria-hidden="true"></span>
              <span id="marketSyncText">${e(market.fetchedAt ? (market.stale ? m.cached : m.live) : m.loading)}</span>
              <span id="marketUpdatedText" class="m3-market-updated notranslate"></span>
            </span>
          </div>
          <div class="m3-market-controls">
            <button type="button" id="marketChartOpenBtn" class="btn btn-tonal btn-sm" data-open-chart="key_toman">📈 <span data-i18n="marketChartBtn">نمودار</span></button>
            <button type="button" id="marketRefreshBtn" class="btn btn-ghost btn-sm m3-market-refresh" title="${e(m.refreshTitle)}" aria-label="${e(m.refreshTitle)}">↻</button>
          </div>
        </div>
        <div class="m3-market-priority-grid">
          <article class="m3-market-card m3-market-card-primary" data-market-card="dragonsteam">
            <div class="m3-market-card-head">
              <div class="m3-market-card-id"><span class="m3-market-icon notranslate" aria-hidden="true">🔑</span><div><h3 data-i18n="marketDsTitle">${e(m.dsTitle)}</h3><span class="m3-market-sub" lang="en" dir="ltr">Mann Co. Supply Crate Key</span></div></div>
              <a href="${e(ds.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="m3-market-src-chip notranslate" lang="en" dir="ltr">DragonSteam ↗</a>
            </div>
            <div class="m3-market-price-row">
              <div class="m3-market-metric"><span class="m3-market-lbl" data-i18n="marketBuyLbl">${e(m.dsBuyLbl)}</span><strong id="mktDsBuy" class="m3-market-val notranslate">${ds.buyToman ? `${fmtFa(ds.buyToman)} تومان` : '---'}</strong></div>
              <div class="m3-market-metric"><span class="m3-market-lbl" data-i18n="marketSellLbl">${e(m.dsSellLbl)}</span><strong id="mktDsSell" class="m3-market-val m3-market-val-muted notranslate">${ds.sellToman ? `${fmtFa(ds.sellToman)} تومان` : '---'}</strong></div>
            </div>
            <div class="m3-market-card-foot">
              <button type="button" class="btn btn-ghost btn-sm" data-open-chart="key_toman">📈 <span data-i18n="marketChartBtn">نمودار</span></button>
              <a href="${e(ds.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-tonal btn-sm" data-i18n="marketDsVisit">${e(m.dsVisit)}</a>
            </div>
          </article>
          <article class="m3-market-card m3-market-card-metals" data-market-card="digikala">
            <div class="m3-market-card-head">
              <div class="m3-market-card-id"><span class="m3-market-icon notranslate" aria-hidden="true">🪙</span><div><h3 data-i18n="marketDgTitle">${e(m.dgTitle)}</h3><span id="mktMetalUnitLabel" class="m3-market-sub">${e(m.unitMg)}</span></div></div>
              <a href="${e(gold.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="m3-market-src-chip notranslate" lang="en" dir="ltr">Digikala Wealth ↗</a>
            </div>
            ${pillBar(null, 'واحد وزن فلزات', unitBtns, 'full-width tonal m3-market-unit-bar')}
            <div class="m3-metal-split">
              ${metals.map((mt) => { const chg = fmtChg(mt.q.changePct, 2); return `
              <div class="m3-metal-box">
                <div class="m3-metal-top"><span class="m3-metal-name" data-i18n="${mt.lblKey}">${e(mt.lbl)}</span><div class="m3-metal-badges"><span id="mkt${mt.key}Chg" class="m3-market-chg notranslate${chg.cls}">${chg.txt}</span><button type="button" class="m3-mini-chart-btn" data-open-chart="${mt.chart}" title="نمودار">📈</button></div></div>
                <strong id="mkt${mt.key}Toman" class="m3-market-val notranslate">${mt.q.pricePerMgToman ? `${fmtFa(mt.q.pricePerMgToman)} تومان` : '---'}</strong>
                <span id="mkt${mt.key}Rial" class="m3-metal-rial notranslate">${mt.q.pricePerMgRial ? `${fmtFa(mt.q.pricePerMgRial)} ریال` : '---'}</span>
                <a href="${e(mt.q.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-tonal btn-sm m3-metal-btn" data-i18n="${mt.visitKey}">${e(mt.visit)}</a>
              </div>`; }).join('')}
            </div>
            <div id="mktGlobalChips" class="m3-market-chips${gm?.goldOzUsd || gm?.silverOzUsd || market.usdToman ? '' : ' hidden'}">
              <span id="mktXauOz" class="m3-market-chip notranslate${gm?.goldOzUsd ? '' : ' hidden'}">${gm?.goldOzUsd ? `🌍 انس طلا: <bdi dir="ltr">${fmtUsdSsr(gm.goldOzUsd)}</bdi>` : ''}</span>
              <span id="mktXagOz" class="m3-market-chip notranslate${gm?.silverOzUsd ? '' : ' hidden'}">${gm?.silverOzUsd ? `🥈 انس نقره: <bdi dir="ltr">${fmtUsdSsr(gm.silverOzUsd)}</bdi>` : ''}</span>
              <span id="mktUsdFree" class="m3-market-chip notranslate${market.usdToman ? '' : ' hidden'}">${market.usdToman ? `💵 دلار آزاد: <bdi dir="ltr">${fmtFa(market.usdToman)} ت</bdi>` : ''}</span>
            </div>
            <p class="m3-market-source-note" id="mktDigikalaSource">🏛️ ${e(m.dgSource)}</p>
          </article>
          <article class="m3-market-card" data-market-card="tf2crypto">
            <div class="m3-market-card-head">
              <div class="m3-market-card-id"><span class="m3-market-icon notranslate" aria-hidden="true">💎</span><div><h3 data-i18n="marketTfTitle">${e(m.tfTitle)}</h3><span class="m3-market-sub" lang="en" dir="ltr">Munchy Bot · USD / Crypto</span></div></div>
              <a href="${e(tf.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="m3-market-src-chip notranslate" lang="en" dir="ltr">TF2Crypto ↗</a>
            </div>
            <div class="m3-market-price-row">
              <div class="m3-market-metric"><span class="m3-market-lbl" data-i18n="marketBuyLbl">${e(m.tfBuyLbl)}</span><strong id="mktTfBuy" class="m3-market-val notranslate" lang="en" dir="ltr">${fmtUsdSsr(tf.buyUsd)}</strong><span id="mktTfBuyToman" class="m3-market-eq notranslate">${tfBuyToman ? `≈ ${fmtFa(tfBuyToman)} ت` : ''}</span></div>
              <div class="m3-market-metric"><span class="m3-market-lbl" data-i18n="marketSellLbl">${e(m.tfSellLbl)}</span><strong id="mktTfSell" class="m3-market-val m3-market-val-muted notranslate" lang="en" dir="ltr">${fmtUsdSsr(tf.sellUsd)}</strong><span id="mktTfSellToman" class="m3-market-eq notranslate">${tfSellToman ? `≈ ${fmtFa(tfSellToman)} ت` : ''}</span></div>
            </div>
            <div class="m3-market-chips">
              <span id="mktTfStock" class="m3-market-chip notranslate">${tf.stock !== null ? `📦 ${fmtFa(tf.stock)} کلید` : '📦 ---'}</span>
              <span id="mktTfSpace" class="m3-market-chip notranslate">${tf.spaceLeft !== null ? `📥 ${fmtFa(tf.spaceLeft)} ظرفیت` : ''}</span>
            </div>
            <div class="m3-market-card-foot">
              <span id="mktTfSpread" class="m3-market-foot-note notranslate" lang="en" dir="ltr">${tf.buyUsd && tf.sellUsd ? `Spread: $${(tf.buyUsd - tf.sellUsd).toFixed(2)}` : ''}</span>
              <a href="${e(tf.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-tonal btn-sm" data-i18n="marketTfVisit">${e(m.tfVisit)}</a>
            </div>
          </article>
        </div>
        <div id="marketCryptoWrap" class="m3-market-crypto-wrap hidden">
          <div class="m3-subsec-head">
            <span data-i18n="marketCoinsHead">🪙 سکه‌های رسمی طلا (منبع: TGJU)</span>
            <a href="https://www.tgju.org/" target="_blank" rel="noopener noreferrer" class="m3-metal-link notranslate" lang="en" dir="ltr">TGJU ↗</a>
          </div>
          <div id="marketCoinsGrid" class="m3-market-coins-grid">
            ${(market.coins?.items ?? []).map((coin) => { const chg = fmtChg(coin.change24h, 2); const ico = coin.id === 'sekee' ? '🥇' : coin.id === 'nim' ? '🌗' : coin.id === 'rob' ? '🌘' : coin.id === 'gerami' ? '✨' : '🪙'; return `
              <div class="m3-crypto-tile m3-coin-tile" data-coin-id="${e(coin.id)}">
                <div class="m3-crypto-top"><span class="m3-coin-ico notranslate" aria-hidden="true">${ico}</span><span class="m3-crypto-name">${e(coin.nameFa)}</span><span class="m3-market-chg notranslate${chg.cls}">${chg.txt}</span><button type="button" class="m3-mini-chart-btn" data-open-chart="${e(coin.id)}" title="نمودار">📈</button></div>
                <strong class="m3-crypto-main notranslate">${coin.priceToman ? `${fmtFa(coin.priceToman)} تومان` : '---'}</strong>
              </div>`; }).join('')}
          </div>
          <div class="m3-subsec-head"><span data-i18n="marketCryptoHead">💎 تتر و ارزهای دیجیتال</span></div>
          <div id="marketCryptoGrid" class="m3-market-crypto-grid is-expanded">
            ${market.crypto.items.map((coin) => { const chg = fmtChg(coin.change24h, 2); return `
              <div class="m3-crypto-tile" data-coin="${e(coin.id)}">
                <div class="m3-crypto-top"><span class="m3-crypto-sym notranslate" lang="en" dir="ltr">${e(coin.symbol)}</span><span class="m3-crypto-name">${e(coin.nameFa)}</span><span class="m3-market-chg notranslate${chg.cls}">${chg.txt}</span><button type="button" class="m3-mini-chart-btn" data-open-chart="${e(coin.id)}" title="نمودار">📈</button></div>
                <strong class="m3-crypto-main notranslate">${coin.id === 'usdt' ? (coin.priceToman ? `${fmtFa(coin.priceToman)} تومان` : '---') : fmtUsdSsr(coin.priceUsd)}</strong>
                <span class="m3-crypto-sub notranslate">${coin.id === 'usdt' ? (coin.bestBuyToman ? `خرید ${fmtFa(coin.bestBuyToman)}` : '$1.00') : (coin.priceToman ? `${fmtFa(coin.priceToman)} ت` : '---')}</span>
              </div>`; }).join('')}
          </div>
          <div class="m3-market-crypto-foot">
            <span id="mktCryptoSource" class="muted">${e(m.cryptoSource)}</span>
            <div class="m3-market-crypto-links" lang="en" dir="ltr"><a href="https://kifpool.me/" target="_blank" rel="noopener noreferrer" class="m3-metal-link notranslate">Kifpool ↗</a><a href="https://nobitex.ir/" target="_blank" rel="noopener noreferrer" class="m3-metal-link notranslate">Nobitex ↗</a><a href="https://wallex.ir/" target="_blank" rel="noopener noreferrer" class="m3-metal-link notranslate">Wallex ↗</a><a href="https://www.bybit.com/" target="_blank" rel="noopener noreferrer" class="m3-metal-link notranslate">Bybit ↗</a><a href="https://www.coingecko.com/" target="_blank" rel="noopener noreferrer" class="m3-metal-link notranslate">CoinGecko ↗</a></div>
          </div>
        </div>
        <div class="m3-market-more-row">
          <button type="button" id="marketCryptoToggle" class="btn btn-tonal btn-sm" aria-expanded="false">${e(m.cryptoMore)}</button>
        </div>
        <script id="sgInitialMarketData" type="application/json">${safeSnapshot}</script>
      </div>`;
}

export function renderMarketDialogs(): string {
  return `
    <dialog id="marketChartDialog" class="m3-dialog m3-chart-dialog" aria-labelledby="marketChartDlgTitle">
      <div class="m3-dialog-head">
        <div class="m3-market-title-wrap"><h3 id="marketChartDlgTitle" data-i18n="marketChartTitle">📈 نمودار لحظه‌ای و روند بازار</h3><span id="marketChartSource" class="m3-market-src-chip notranslate" lang="en" dir="ltr"></span></div>
        <button type="button" class="btn btn-ghost btn-sm" data-close-dialog="marketChartDialog" aria-label="بستن">✕</button>
      </div>
      <div class="m3-dialog-body stack">
        <div id="marketChartAssets" class="pill-bar tonal m3-chart-pill-bar" role="tablist"><span class="pill-indicator" aria-hidden="true"></span></div>
        <div class="m3-chart-subbar">
          <div id="marketChartRanges" class="pill-bar tonal" role="tablist"><span class="pill-indicator" aria-hidden="true"></span><button type="button" class="pill-btn" data-chart-range="24h">24H</button><button type="button" class="pill-btn active" data-chart-range="7d">7D</button><button type="button" class="pill-btn" data-chart-range="30d">30D</button></div>
          <strong id="marketChartNow" class="m3-chart-now notranslate">---</strong>
        </div>
        <div id="marketChartStage" class="m3-chart-stage"><svg id="marketChartSvg" viewBox="0 0 600 220" preserveAspectRatio="none" aria-label="نمودار قیمت"></svg><div id="marketChartTooltip" class="m3-chart-tooltip hidden notranslate"></div></div>
        <div class="m3-chart-kpis">
          <div class="kpi-box"><strong id="chartKpiLow" class="notranslate">---</strong><span data-i18n="chartStatLow">کمترین</span></div>
          <div class="kpi-box"><strong id="chartKpiAvg" class="notranslate">---</strong><span data-i18n="chartStatAvg">میانگین</span></div>
          <div class="kpi-box"><strong id="chartKpiHigh" class="notranslate">---</strong><span data-i18n="chartStatHigh">بیشترین</span></div>
          <div class="kpi-box"><strong id="chartKpiChg" class="notranslate">---</strong><span data-i18n="chartStatChg">تغییر</span></div>
        </div>
      </div>
    </dialog>`;
}