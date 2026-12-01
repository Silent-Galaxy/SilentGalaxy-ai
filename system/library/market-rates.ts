import { fetchCoins, fetchCryptoRates } from './market-crypto';
import { fetchAssetHistory } from './market-history';
import {
  BROWSER_HEADERS, COINS_META, CRYPTO_META, METAL_SOURCES, URLS,
  type DigikalaMetalQuote, type GlobalMetalsQuote, type KeyCryptoRate, type KeyTomanRate,
  type MarketHistorySeries, type MarketSnapshot, type RateStatus,
} from './market-types';
import {
  extractJsonNum, fetchGlobalMetals, fetchJson, fetchText, fetchTgjuFeed,
  htmlToText, inRange, parseNum, unescapeJsonLike, type TgjuEntry, type TgjuResponse,
} from './market-utils';

export * from './market-types';

const CACHE_KEY = 'market_rates_v2';
const CACHE_TTL_MS = 120_000;
const REFRESH_COOLDOWN_MS = 20_000;

async function fetchDragonSteam(now: number): Promise<KeyTomanRate | null> {
  const html = await fetchText(URLS.dragonSteam);
  if (!html) return null;
  const text = htmlToText(html);
  const raw = unescapeJsonLike(html);

  const buyFromText = inRange(
    parseNum(text.match(/قیمت\s*خرید(?!\s*از\s*کاربر)(?:\s*\([^)]*\))?[^0-9]{0,40}([\d,]{5,9})\s*تومان/)?.[1]),
    50_000,
    10_000_000,
  );
  const sellFromText = inRange(
    parseNum(text.match(/قیمت\s*(?:خرید از کاربر|فروش به ربات|فروش)[^0-9]{0,40}([\d,]{5,9})\s*تومان/)?.[1]),
    50_000,
    10_000_000,
  );

  const keyPriceObj = raw.match(/"initialKeyPrice"\s*:\s*\{([^}]{0,120})\}/i)?.[1] ?? '';
  const invObj = raw.match(/"initialInventory"\s*:\s*\{([^}]{0,120})\}/i)?.[1] ?? '';
  const buyToman = extractJsonNum(keyPriceObj, ['sell'], 50_000, 10_000_000) ?? buyFromText ?? extractJsonNum(raw, ['sellToUserPrice', 'buyPrice', 'price', 'currentPrice'], 50_000, 10_000_000);
  const sellToman = extractJsonNum(keyPriceObj, ['buy'], 50_000, 10_000_000) ?? sellFromText ?? extractJsonNum(raw, ['buyFromUserPrice', 'sellToBotPrice', 'userSellPrice'], 50_000, 10_000_000);
  const stock = inRange(
    extractJsonNum(invObj, ['keys', 'keyStock', 'stock'], 0, 100_000)
      ?? parseNum(text.match(/موجودی\s*:?\s*کلید\s*TF2\s*:?\s*(\d[\d,]*)/i)?.[1])
      ?? extractJsonNum(raw, ['keyStock', 'stock', 'inventory'], 0, 100_000),
    0,
    100_000,
  );

  if (buyToman === null && sellToman === null) return null;

  const avgToman = inRange(parseNum(text.match(/میانگین[^0-9]{0,25}([\d,]{5,9})\s*تومان/)?.[1]), 50_000, 10_000_000);
  const maxToman = inRange(parseNum(text.match(/حداکثر[^0-9]{0,25}([\d,]{5,9})\s*تومان/)?.[1]), 50_000, 10_000_000);
  const minToman = inRange(parseNum(text.match(/حداقل[^0-9]{0,25}([\d,]{5,9})\s*تومان/)?.[1]), 50_000, 10_000_000);

  let changePct: number | null = null;
  const chgMatch = text.match(/فعلی\s*([△▲▽▼+\-]?)\s*(\d+(?:\.\d+)?)\s*%/);
  if (chgMatch) {
    const val = parseNum(chgMatch[2]);
    if (val !== null) changePct = /[▽▼\-]/.test(chgMatch[1] ?? '') ? -val : val;
  }

  const history7d: Array<{ t: string; buy: number; sell: number | null }> = [];
  const histBlock = raw.match(/"initialPriceHistory"\s*:\s*\{[^[]*"keys"\s*:\s*\[([^\]]+)\]/i)?.[1] ?? '';
  for (const item of histBlock.match(/\{[^}]+\}/g) ?? []) {
    const buy = extractJsonNum(item, ['priceSell', 'sell'], 50_000, 10_000_000);
    const sell = extractJsonNum(item, ['priceBuy', 'buy'], 50_000, 10_000_000);
    const t = item.match(/"(?:date|createdAt|timestamp|day|label)"\s*:\s*"([^"]+)"/i)?.[1] ?? `#${history7d.length + 1}`;
    if (buy !== null) history7d.push({ t, buy, sell });
  }

  return {
    buyToman,
    sellToman,
    stock,
    history7d,
    changePct,
    avgToman,
    minToman,
    maxToman,
    sourceUrl: URLS.dragonSteam,
    updatedAt: now,
    status: 'live',
  };
}

async function fetchTf2Crypto(now: number): Promise<KeyCryptoRate | null> {
  const [html, dataJson] = await Promise.all([
    fetchText(URLS.tf2Crypto),
    fetchJson<unknown>(URLS.tf2CryptoData, { ...BROWSER_HEADERS, Accept: 'application/json' }),
  ]);
  const text = html ? htmlToText(html) : '';
  const combinedRaw = `${html ? unescapeJsonLike(html) : ''} ${dataJson ? JSON.stringify(dataJson) : ''}`;

  const buyText = inRange(
    parseNum(text.match(/(?:buy\s*1\s*key[^$]{0,60}|cost\s*you\s*)\$\s*(\d+(?:\.\d{1,4})?)/i)?.[1]),
    0.5,
    10,
  );
  const sellText = inRange(
    parseNum(text.match(/(?:sell\s*1\s*key[^$]{0,60}|get\s*(?:you\s*)?)\$\s*(\d+(?:\.\d{1,4})?)/i)?.[1]),
    0.5,
    10,
  );

  const buyUsd = buyText ?? extractJsonNum(combinedRaw, ['buyPrice', 'buy_price', 'sellToUser', 'buy'], 0.5, 10);
  const sellUsd = sellText ?? extractJsonNum(combinedRaw, ['sellPrice', 'sell_price', 'buyFromUser', 'sell'], 0.5, 10);
  const stock = inRange(
    parseNum(text.match(/(\d[\d,]*)\s+keys?\s+in\s+stock/i)?.[1]) ?? extractJsonNum(combinedRaw, ['stock', 'keysInStock', 'keyCount'], 0, 500_000),
    0,
    500_000,
  );
  const spaceLeft = inRange(
    parseNum(text.match(/(\d[\d,]*)\s+slots?\s+of\s+space/i)?.[1]) ?? extractJsonNum(combinedRaw, ['space', 'spaceLeft', 'slotsLeft'], 0, 500_000),
    0,
    500_000,
  );

  if (buyUsd === null && sellUsd === null) return null;
  return {
    buyUsd,
    sellUsd,
    stock,
    spaceLeft,
    sourceUrl: URLS.tf2Crypto,
    updatedAt: now,
    status: 'live',
  };
}

async function fetchDigikalaMetal(kind: 'gold' | 'silver', now: number): Promise<DigikalaMetalQuote | null> {
  const isGold = kind === 'gold';
  const url = isGold ? URLS.digikalaGold : URLS.digikalaSilver;
  const html = await fetchText(url);
  if (!html || /Just a moment|cf-browser-verification/i.test(html)) return null;

  const text = htmlToText(html);
  const raw = unescapeJsonLike(html);
  const [minRial, maxRial] = isGold ? [40_000, 5_000_000] : [400, 250_000];
  const label = isGold ? 'طلا' : 'نقره';

  const headlineRe = new RegExp(`نرخ\\s*لحظه(?:\\s*ای|‌ای)?\\s*1\\s*میلی\\s*گرم\\s*${label}\\s*([\\d,]{3,10})(?:\\s*(ریال|تومان))?\\s*(?:قیمت|میلی|تغییرات|$)`);
  const primaryRe = new RegExp(`نرخ\\s*لحظه(?:\\s*ای|‌ای)?\\s*1\\s*میلی\\s*گرم\\s*${label}[^0-9]{0,90}([\\d,]{3,10})\\s*(ریال|تومان)`);
  const fallbackRe = new RegExp(`1\\s*میلی\\s*گرم\\s*${label}[^0-9]{0,160}([\\d,]{3,10})\\s*(ریال|تومان)`);
  const m = text.match(headlineRe) ?? text.match(primaryRe) ?? text.match(fallbackRe);

  let pricePerMgRial: number | null = null;
  if (m) {
    const val = parseNum(m[1]);
    if (val !== null) {
      const rial = m[2] === 'تومان' ? val * 10 : val;
      pricePerMgRial = inRange(rial, minRial, maxRial);
    }
  }
  if (pricePerMgRial === null) {
    const jsonKeys = isGold
      ? ['goldPrice', 'gold_price', 'currentPrice', 'current_price', 'latestPrice', 'latest_price', 'lastPrice', 'last_price', 'unitPrice', 'unit_price', 'milligramPrice', 'buyPrice', 'buy_price', 'price']
      : ['silverPrice', 'silver_price', 'currentPrice', 'current_price', 'latestPrice', 'latest_price', 'lastPrice', 'last_price', 'unitPrice', 'unit_price', 'milligramPrice', 'buyPrice', 'buy_price', 'price'];
    pricePerMgRial = extractJsonNum(raw, jsonKeys, minRial, maxRial);
  }
  if (pricePerMgRial === null) {
    const lowVal = inRange(parseNum(text.match(/پایین\s*ترین\s*قیمت[^0-9]{0,25}([\d,]{3,10})\s*ریال/)?.[1]), minRial, maxRial);
    const highVal = inRange(parseNum(text.match(/بالاترین\s*قیمت[^0-9]{0,25}([\d,]{3,10})\s*ریال/)?.[1]), minRial, maxRial);
    if (lowVal !== null && highVal !== null) pricePerMgRial = Math.round((lowVal + highVal) / 2);
  }
  if (pricePerMgRial === null) return null;

  let changePct: number | null = null;
  const idx = m?.index ?? text.indexOf(`میلی گرم ${label}`);
  if (idx >= 0) {
    const windowTxt = text.slice(Math.max(0, idx - 80), idx + 380);
    const pctMatch = windowTxt.match(/([+\-]?)\s*(\d+(?:\.\d+)?)\s*%/);
    if (pctMatch) {
      const pct = parseNum(pctMatch[2]);
      if (pct !== null && pct <= 50) changePct = pctMatch[1] === '-' ? -pct : pct;
    }
  }

  return {
    pricePerMgRial: Math.round(pricePerMgRial),
    pricePerMgToman: Math.round(pricePerMgRial / 10),
    changePct,
    sourceUrl: url,
    sourceFa: isGold ? METAL_SOURCES.goldFa : METAL_SOURCES.silverFa,
    sourceEn: isGold ? METAL_SOURCES.goldEn : METAL_SOURCES.silverEn,
    updatedAt: now,
    status: 'live',
  };
}

interface WallGoldMarket { symbol?: string; lastPrice?: string; marketCap?: { lastPrice?: string; '24hChangePrice'?: string } }
interface WallGoldResponse { result?: WallGoldMarket[] | { markets?: WallGoldMarket[]; symbols?: Record<string, WallGoldMarket> } }

function parseWgPct(rawChg: string | number | undefined, gramToman: number): number | null {
  const chg = parseNum(rawChg);
  if (chg === null || chg === 0) return null;
  if (Math.abs(chg) <= 30) return Number(chg.toFixed(2));
  const pct = (chg / gramToman) * 100;
  return Math.abs(pct) <= 30 ? Number(pct.toFixed(2)) : null;
}

async function fetchDigikalaMetals(
  now: number,
  tgjuPromise?: Promise<TgjuResponse | null>,
  globalMetalsPromise?: Promise<GlobalMetalsQuote | null>,
  getUsdToman?: () => Promise<number | null>,
): Promise<{ gold: DigikalaMetalQuote | null; silver: DigikalaMetalQuote | null }> {
  const jsonHeaders = { ...BROWSER_HEADERS, Accept: 'application/json' };
  const [dkGoldRes, dkSilverRes, wgRes] = await Promise.allSettled([
    fetchDigikalaMetal('gold', now), fetchDigikalaMetal('silver', now), fetchJson<WallGoldResponse>(URLS.wallGold, jsonHeaders),
  ]);
  let gold = dkGoldRes.status === 'fulfilled' ? dkGoldRes.value : null;
  let silver = dkSilverRes.status === 'fulfilled' ? dkSilverRes.value : null;

  if ((!gold || !silver) && wgRes.status === 'fulfilled' && wgRes.value?.result) {
    const res = wgRes.value.result;
    const list: WallGoldMarket[] = Array.isArray(res) ? res : Array.isArray(res.markets) ? res.markets : Object.values(res.symbols || {});
    const mkWgQuote = (kind: 'gold' | 'silver', item: WallGoldMarket | undefined, scale = 1): DigikalaMetalQuote | null => {
      const gramToman = parseNum(item?.marketCap?.lastPrice ?? item?.lastPrice);
      const [minR, maxR] = kind === 'gold' ? [40_000, 5_000_000] : [400, 250_000];
      const rial = gramToman !== null ? inRange(Math.round((gramToman * scale) / 100), minR, maxR) : null;
      if (rial === null || gramToman === null) return null;
      return {
        pricePerMgRial: rial, pricePerMgToman: Math.round(rial / 10), changePct: parseWgPct(item?.marketCap?.['24hChangePrice'], gramToman),
        sourceUrl: kind === 'gold' ? URLS.digikalaGold : URLS.digikalaSilver,
        sourceFa: kind === 'gold' ? `مرجع قیمت لحظه‌ای طلا (وال‌گلد) · پیوند به ${METAL_SOURCES.goldFa}` : 'مرجع قیمت لحظه‌ای نقره ۹۹۹ (وال‌گلد) · پیوند به نقره دیجیتال دیجی‌کالا',
        sourceEn: kind === 'gold' ? 'Live 18K gold benchmark (WallGold) · Digikala Gold link' : 'Live 999 silver benchmark (WallGold) · Digikala Silver link',
        updatedAt: now, status: 'live',
      };
    };
    if (!gold) gold = mkWgQuote('gold', list.find((m) => m.symbol === 'GLD_18C_750TMN'));
    if (!silver) {
      const slv999 = list.find((m) => m.symbol === 'SLV_999TMN');
      silver = slv999 ? mkWgQuote('silver', slv999) : mkWgQuote('silver', list.find((m) => m.symbol === 'SLV_925TMN'), 999 / 925);
    }
  }

  if (!gold || !silver) {
    const cur = (tgjuPromise ? await tgjuPromise : await fetchTgjuFeed(jsonHeaders))?.current;
    const mkTgju = (kind: 'gold' | 'silver', entry: TgjuEntry | undefined): DigikalaMetalQuote | null => {
      const gramRial = parseNum(entry?.p);
      const [minR, maxR] = kind === 'gold' ? [40_000, 5_000_000] : [400, 250_000];
      const rial = gramRial !== null ? inRange(Math.round(gramRial / 1000), minR, maxR) : null;
      if (rial === null) return null;
      const dp = typeof entry?.dp === 'number' && entry.dp <= 30 ? (entry.dt === 'low' ? -entry.dp : entry.dp) : null;
      return {
        pricePerMgRial: rial, pricePerMgToman: Math.round(rial / 10), changePct: dp,
        sourceUrl: kind === 'gold' ? URLS.digikalaGold : URLS.digikalaSilver,
        sourceFa: kind === 'gold' ? 'مرجع نرخ طلا (TGJU) · پیوند به طلای دیجیتال دیجی‌کالا' : 'مرجع نرخ نقره (TGJU) · پیوند به نقره دیجیتال دیجی‌کالا',
        sourceEn: kind === 'gold' ? 'Live 18K gold benchmark (TGJU) · Digikala Gold link' : 'Live 999 silver benchmark (TGJU) · Digikala Silver link',
        updatedAt: now, status: 'live',
      };
    };
    if (!gold) gold = mkTgju('gold', cur?.geram18);
    if (!silver) silver = mkTgju('silver', cur?.silver_999 ?? cur?.silver);
  }

  if ((!gold || !silver) && globalMetalsPromise && getUsdToman) {
    const [gm, usdToman] = await Promise.all([globalMetalsPromise, getUsdToman()]);
    if (gm && usdToman) {
      const mkGlobal = (kind: 'gold' | 'silver', ozUsd: number | null, chg: number | null): DigikalaMetalQuote | null => {
        if (!ozUsd) return null;
        const purity = kind === 'gold' ? 0.75 : 0.999;
        const [minR, maxR] = kind === 'gold' ? [40_000, 5_000_000] : [400, 250_000];
        const rial = inRange(Math.round((ozUsd / 31_103.4768) * purity * usdToman * 10), minR, maxR);
        if (rial === null) return null;
        return {
          pricePerMgRial: rial, pricePerMgToman: Math.round(rial / 10), changePct: chg,
          sourceUrl: kind === 'gold' ? URLS.digikalaGold : URLS.digikalaSilver,
          sourceFa: kind === 'gold' ? `نرخ جهانی طلا (${gm.source}) · پیوند به طلای دیجیتال دیجی‌کالا` : `نرخ جهانی نقره (${gm.source}) · پیوند به نقره دیجیتال دیجی‌کالا`,
          sourceEn: kind === 'gold' ? `Global gold benchmark (${gm.source}) · Digikala Gold link` : `Global silver benchmark (${gm.source}) · Digikala Silver link`,
          updatedAt: now, status: 'live',
        };
      };
      if (!gold) gold = mkGlobal('gold', gm.goldOzUsd, gm.goldChangePct);
      if (!silver) silver = mkGlobal('silver', gm.silverOzUsd, gm.silverChangePct);
    }
  }
  return { gold, silver };
}

export function createEmptySnapshot(): MarketSnapshot {
  return {
    fetchedAt: 0, stale: true, usdToman: null,
    dragonSteam: { buyToman: null, sellToman: null, stock: null, changePct: null, avgToman: null, minToman: null, maxToman: null, history7d: [], sourceUrl: URLS.dragonSteam, updatedAt: null, status: 'unavailable' },
    tf2Crypto: { buyUsd: null, sellUsd: null, stock: null, spaceLeft: null, sourceUrl: URLS.tf2Crypto, updatedAt: null, status: 'unavailable' },
    gold: { pricePerMgRial: null, pricePerMgToman: null, changePct: null, sourceUrl: URLS.digikalaGold, sourceFa: METAL_SOURCES.goldFa, sourceEn: METAL_SOURCES.goldEn, updatedAt: null, status: 'unavailable' },
    silver: { pricePerMgRial: null, pricePerMgToman: null, changePct: null, sourceUrl: URLS.digikalaSilver, sourceFa: METAL_SOURCES.silverFa, sourceEn: METAL_SOURCES.silverEn, updatedAt: null, status: 'unavailable' },
    globalMetals: { goldOzUsd: null, silverOzUsd: null, goldChangePct: null, silverChangePct: null, source: 'Global', updatedAt: null },
    coins: { items: COINS_META.map((c) => ({ id: c.id, nameFa: c.nameFa, nameEn: c.nameEn, priceToman: null, change24h: null })), source: 'TGJU', updatedAt: null, status: 'unavailable' },
    crypto: { items: CRYPTO_META.map((c) => ({ id: c.id, symbol: c.symbol, nameFa: c.nameFa, nameEn: c.nameEn, priceUsd: null, priceToman: null, change24h: null })), source: 'Kifpool · Nobitex · Wallex · Bybit', updatedAt: null, status: 'unavailable' },
  };
}

function mergeSection<T extends { status: RateStatus }>(fresh: T | null, prev: T): T {
  return fresh ?? (prev.status !== 'unavailable' ? { ...prev, status: 'cached' } : prev);
}

function mergeItemsSection<T extends { id: string }>(
  fresh: { items: T[]; source: string; updatedAt: number | null; status: RateStatus } | null,
  prev: { items: T[]; source: string; updatedAt: number | null; status: RateStatus },
  isMissing: (item: T) => boolean,
) {
  if (!fresh) return prev.status !== 'unavailable' ? { ...prev, status: 'cached' as const } : prev;
  const prevMap = new Map(prev.items.map((i) => [i.id, i]));
  return { ...fresh, items: fresh.items.map((item) => { const old = prevMap.get(item.id); return isMissing(item) && old && !isMissing(old) ? old : item; }) };
}

async function ensureCacheTable(db: D1Database): Promise<void> {
  await db.prepare(
    'CREATE TABLE IF NOT EXISTS market_cache (cache_key TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at INTEGER NOT NULL)',
  ).run();
}

export async function getCachedMarketSnapshot(db: D1Database): Promise<{ snapshot: MarketSnapshot; isFresh: boolean } | null> {
  try {
    const row = await db.prepare('SELECT payload, updated_at FROM market_cache WHERE cache_key = ?')
      .bind(CACHE_KEY)
      .first<{ payload: string; updated_at: number }>();
    if (!row?.payload) return null;
    const parsed = JSON.parse(row.payload) as MarketSnapshot;
    const age = Date.now() - Number(row.updated_at || parsed.fetchedAt || 0);
    return { snapshot: { ...parsed, stale: age >= CACHE_TTL_MS }, isFresh: age < CACHE_TTL_MS };
  } catch {
    return null;
  }
}

async function saveMarketSnapshot(db: D1Database, snapshot: MarketSnapshot): Promise<void> {
  const payload = JSON.stringify(snapshot);
  try {
    await db.prepare(
      'INSERT INTO market_cache (cache_key, payload, updated_at) VALUES (?, ?, ?) ON CONFLICT(cache_key) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at',
    ).bind(CACHE_KEY, payload, snapshot.fetchedAt).run();
  } catch {
    try {
      await ensureCacheTable(db);
      await db.prepare(
        'INSERT INTO market_cache (cache_key, payload, updated_at) VALUES (?, ?, ?) ON CONFLICT(cache_key) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at',
      ).bind(CACHE_KEY, payload, snapshot.fetchedAt).run();
    } catch (err) {
      console.error('saveMarketSnapshot error:', err);
    }
  }
}

export async function getMarketRates(db: D1Database, forceRefresh = false): Promise<{ snapshot: MarketSnapshot; cacheHit: boolean }> {
  const cached = await getCachedMarketSnapshot(db);
  const now = Date.now();

  if (cached) {
    const age = now - cached.snapshot.fetchedAt;
    const hasMissingCrypto = cached.snapshot.crypto.items.some((i) => i.priceUsd === null && i.priceToman === null);
    if ((!forceRefresh && cached.isFresh && !hasMissingCrypto) || (age < REFRESH_COOLDOWN_MS)) {
      return { snapshot: cached.snapshot, cacheHit: true };
    }
  }

  const empty = createEmptySnapshot();
  const base: MarketSnapshot = {
    ...empty, ...cached?.snapshot,
    coins: cached?.snapshot?.coins ?? empty.coins,
    globalMetals: cached?.snapshot?.globalMetals ?? empty.globalMetals,
  };
  const jsonHeaders = { ...BROWSER_HEADERS, Accept: 'application/json' };
  const tgjuPromise = fetchTgjuFeed(jsonHeaders);
  const globalMetalsPromise = fetchGlobalMetals(now, jsonHeaders);
  const cryptoPromise = fetchCryptoRates(now, tgjuPromise);
  const getUsdToman = () => cryptoPromise.then((r) => r?.crypto.items.find((c) => c.id === 'usdt')?.priceToman ?? r?.usdToman ?? null).catch(() => null);

  const [dsRes, tfRes, metalsRes, coinsRes, cryptoRes, gmRes] = await Promise.allSettled([
    fetchDragonSteam(now),
    fetchTf2Crypto(now),
    fetchDigikalaMetals(now, tgjuPromise, globalMetalsPromise, getUsdToman),
    fetchCoins(now, tgjuPromise),
    cryptoPromise,
    globalMetalsPromise,
  ]);

  const dragonSteam = mergeSection(dsRes.status === 'fulfilled' ? dsRes.value : null, base.dragonSteam);
  const tf2Crypto = mergeSection(tfRes.status === 'fulfilled' ? tfRes.value : null, base.tf2Crypto);
  const metals = metalsRes.status === 'fulfilled' ? metalsRes.value : { gold: null, silver: null };
  const gold = mergeSection(metals.gold, base.gold);
  const silver = mergeSection(metals.silver, base.silver);
  const coins = mergeItemsSection(coinsRes.status === 'fulfilled' ? coinsRes.value : null, base.coins, (c) => c.priceToman === null);
  const cryptoPayload = cryptoRes.status === 'fulfilled' ? cryptoRes.value : null;
  const crypto = mergeItemsSection(cryptoPayload?.crypto ?? null, base.crypto, (c) => c.priceUsd === null && c.priceToman === null);
  const globalMetals = (gmRes.status === 'fulfilled' ? gmRes.value : null) ?? base.globalMetals;
  const usdToman = cryptoPayload?.usdToman ?? base.usdToman ?? null;

  const anyLive = [dragonSteam, tf2Crypto, gold, silver, coins, crypto].some((s) => s.status === 'live');
  const snapshot: MarketSnapshot = { fetchedAt: anyLive ? now : (base.fetchedAt || now), stale: !anyLive, usdToman, dragonSteam, tf2Crypto, gold, silver, globalMetals, coins, crypto };

  if (anyLive || !cached) await saveMarketSnapshot(db, snapshot);
  return { snapshot, cacheHit: false };
}

export async function getMarketHistory(db: D1Database, rawAsset: string, rawRange: string): Promise<MarketHistorySeries> {
  return fetchAssetHistory(db, rawAsset, rawRange, async () => (await getMarketRates(db, false)).snapshot);
}