export type RateStatus = 'live' | 'cached' | 'unavailable';

export interface KeyTomanRate {
  buyToman: number | null;
  sellToman: number | null;
  stock: number | null;
  changePct: number | null;
  avgToman: number | null;
  minToman: number | null;
  maxToman: number | null;
  history7d?: Array<{ t: string; buy: number; sell: number | null }>;
  sourceUrl: string;
  updatedAt: number | null;
  status: RateStatus;
}

export interface KeyCryptoRate {
  buyUsd: number | null;
  sellUsd: number | null;
  stock: number | null;
  spaceLeft: number | null;
  sourceUrl: string;
  updatedAt: number | null;
  status: RateStatus;
}

export interface DigikalaMetalQuote {
  pricePerMgRial: number | null;
  pricePerMgToman: number | null;
  changePct: number | null;
  sourceUrl: string;
  sourceFa: string;
  sourceEn: string;
  updatedAt: number | null;
  status: RateStatus;
}

export interface CryptoAssetQuote {
  id: 'usdt' | 'btc' | 'eth' | 'ton' | 'sol' | 'trx';
  symbol: string;
  nameFa: string;
  nameEn: string;
  priceUsd: number | null;
  priceToman: number | null;
  bestBuyToman?: number | null;
  bestSellToman?: number | null;
  change24h: number | null;
}

export interface CoinAssetQuote {
  id: 'sekee' | 'sekeb' | 'nim' | 'rob' | 'gerami';
  nameFa: string;
  nameEn: string;
  priceToman: number | null;
  change24h: number | null;
}

export interface MarketSnapshot {
  fetchedAt: number;
  stale: boolean;
  dragonSteam: KeyTomanRate;
  tf2Crypto: KeyCryptoRate;
  gold: DigikalaMetalQuote;
  silver: DigikalaMetalQuote;
  coins: {
    items: CoinAssetQuote[];
    source: string;
    updatedAt: number | null;
    status: RateStatus;
  };
  crypto: {
    items: CryptoAssetQuote[];
    source: string;
    updatedAt: number | null;
    status: RateStatus;
  };
}

const CACHE_KEY = 'market_rates_v1';
const CACHE_TTL_MS = 120_000;
const REFRESH_COOLDOWN_MS = 20_000;
const UPSTREAM_TIMEOUT_MS = 9500;

const URLS = {
  dragonSteam: 'https://dragonsteam.net/tf2/mann-co-supply-crate-key',
  tf2Crypto: 'https://tf2crypto.com/',
  tf2CryptoData: 'https://tf2crypto.com/__data.json',
  digikalaGold: 'https://www.digikala.com/wealth/landing/digital-gold/',
  digikalaSilver: 'https://www.digikala.com/wealth/landing/digital-silver/',
  wallGold: 'https://api.wallgold.ir/api/v1/markets',
  tgjuAjax: 'https://call4.tgju.org/ajax.json',
  tgjuHistory: 'https://api.tgju.org/v1/market/indicator/summary-table-data/',
  kucoinCandles: 'https://api.kucoin.com/api/v1/market/candles',
  wallexHistory: 'https://api.wallex.ir/v1/udf/history',
  nobitexStats: 'https://apiv2.nobitex.ir/market/stats?srcCurrency=usdt,btc,eth,ton,sol,trx&dstCurrency=rls,usdt',
  wallexMarkets: 'https://api.wallex.ir/v1/markets',
  kucoinTickers: 'https://api.kucoin.com/api/v1/market/allTickers',
  coinGecko: 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,tether,the-open-network,solana,tron&vs_currencies=usd&include_24hr_change=true',
} as const;

const METAL_SOURCES = {
  goldFa: 'تأمین‌کنندگان مورد تأیید اتحادیه طلا و جواهر تهران · پشتوانه بانک کارگشایی',
  goldEn: 'Tehran Gold & Jewelry Union suppliers · Bank Kargoshaei custody',
  silverFa: 'تأمین‌کنندگان مورد تأیید اتحادیه تهران و بورس کالا · پشتوانه بانک کارگشایی',
  silverEn: 'Tehran Union suppliers & Mercantile Exchange · Bank Kargoshaei',
} as const;

const BROWSER_HEADERS: Record<string, string> = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'fa-IR,fa;q=0.9,en-US;q=0.8,en;q=0.7',
};

function normalizeDigits(raw: string): string {
  return raw
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/٬/g, ',')
    .replace(/٫/g, '.')
    .replace(/٪/g, '%')
    .replace(/[\u200c\u200f\u00a0]/g, ' ');
}

function parseNum(raw: string | number | null | undefined): number | null {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  if (!raw) return null;
  const cleaned = normalizeDigits(String(raw)).replace(/,/g, '').trim();
  const match = cleaned.match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const num = Number(match[0]);
  return Number.isFinite(num) ? num : null;
}

function htmlToText(html: string): string {
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&zwnj;|&#8204;|&#x200c;/gi, ' ')
    .replace(/&amp;/gi, '&');
  return normalizeDigits(stripped).replace(/\s+/g, ' ').trim();
}

function unescapeJsonLike(html: string): string {
  return normalizeDigits(html.replace(/\\"/g, '"').replace(/\\\\/g, '\\'));
}

function inRange(n: number | null, min: number, max: number): number | null {
  return n !== null && n >= min && n <= max ? n : null;
}

function extractJsonNum(haystack: string, keys: string[], min: number, max: number): number | null {
  for (const key of keys) {
    const re = new RegExp(`"${key}"\\s*:\\s*"?(-?\\d+(?:\\.\\d+)?)"?`, 'i');
    const m = haystack.match(re);
    const val = inRange(parseNum(m?.[1]), min, max);
    if (val !== null) return val;
  }
  return null;
}

async function fetchText(url: string, headers: Record<string, string> = BROWSER_HEADERS): Promise<string | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const res = await fetch(url, { headers, signal: ctrl.signal, redirect: 'follow' });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJson<T>(url: string, headers: Record<string, string> = { Accept: 'application/json' }): Promise<T | null> {
  const txt = await fetchText(url, headers);
  if (!txt) return null;
  try {
    return JSON.parse(txt) as T;
  } catch {
    return null;
  }
}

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
interface TgjuEntry { p?: string; dp?: number; dt?: string }
interface TgjuResponse { current?: Record<string, TgjuEntry> }

function parseWgPct(rawChg: string | number | undefined, gramToman: number): number | null {
  const chg = parseNum(rawChg);
  if (chg === null || chg === 0) return null;
  if (Math.abs(chg) <= 30) return Number(chg.toFixed(2));
  const pct = (chg / gramToman) * 100;
  return Math.abs(pct) <= 30 ? Number(pct.toFixed(2)) : null;
}

async function fetchDigikalaMetals(now: number, tgjuPromise?: Promise<TgjuResponse | null>): Promise<{ gold: DigikalaMetalQuote | null; silver: DigikalaMetalQuote | null }> {
  const jsonHeaders = { ...BROWSER_HEADERS, Accept: 'application/json' };
  const [dkGoldRes, dkSilverRes, wgRes] = await Promise.allSettled([
    fetchDigikalaMetal('gold', now),
    fetchDigikalaMetal('silver', now),
    fetchJson<WallGoldResponse>(URLS.wallGold, jsonHeaders),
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
        pricePerMgRial: rial,
        pricePerMgToman: Math.round(rial / 10),
        changePct: parseWgPct(item?.marketCap?.['24hChangePrice'], gramToman),
        sourceUrl: kind === 'gold' ? URLS.digikalaGold : URLS.digikalaSilver,
        sourceFa: kind === 'gold' ? `مرجع قیمت لحظه‌ای طلا (وال‌گلد) · پیوند به ${METAL_SOURCES.goldFa}` : 'مرجع قیمت لحظه‌ای نقره ۹۹۹ (وال‌گلد) · پیوند به نقره دیجیتال دیجی‌کالا',
        sourceEn: kind === 'gold' ? 'Live 18K gold benchmark (WallGold) · Digikala Gold link' : 'Live 999 silver benchmark (WallGold) · Digikala Silver link',
        updatedAt: now,
        status: 'live',
      };
    };
    if (!gold) gold = mkWgQuote('gold', list.find((m) => m.symbol === 'GLD_18C_750TMN'));
    if (!silver) {
      const slv999 = list.find((m) => m.symbol === 'SLV_999TMN');
      const slv925 = list.find((m) => m.symbol === 'SLV_925TMN');
      silver = slv999 ? mkWgQuote('silver', slv999) : mkWgQuote('silver', slv925, 999 / 925);
    }
  }

  if (!gold || !silver) {
    const tgju = tgjuPromise ? await tgjuPromise : await fetchJson<TgjuResponse>(URLS.tgjuAjax, jsonHeaders);
    const cur = tgju?.current;
    const mkTgju = (kind: 'gold' | 'silver', entry: TgjuEntry | undefined): DigikalaMetalQuote | null => {
      const gramRial = parseNum(entry?.p);
      const [minR, maxR] = kind === 'gold' ? [40_000, 5_000_000] : [400, 250_000];
      const rial = gramRial !== null ? inRange(Math.round(gramRial / 1000), minR, maxR) : null;
      if (rial === null) return null;
      const dp = typeof entry?.dp === 'number' && entry.dp <= 30 ? (entry.dt === 'low' ? -entry.dp : entry.dp) : null;
      return {
        pricePerMgRial: rial,
        pricePerMgToman: Math.round(rial / 10),
        changePct: dp,
        sourceUrl: kind === 'gold' ? URLS.digikalaGold : URLS.digikalaSilver,
        sourceFa: kind === 'gold' ? 'مرجع نرخ طلا (TGJU) · پیوند به طلای دیجیتال دیجی‌کالا' : 'مرجع نرخ نقره (TGJU) · پیوند به نقره دیجیتال دیجی‌کالا',
        sourceEn: kind === 'gold' ? 'Live 18K gold benchmark (TGJU) · Digikala Gold link' : 'Live 999 silver benchmark (TGJU) · Digikala Silver link',
        updatedAt: now,
        status: 'live',
      };
    };
    if (!gold) gold = mkTgju('gold', cur?.geram18);
    if (!silver) silver = mkTgju('silver', cur?.silver_999 ?? cur?.silver);
  }

  return { gold, silver };
}

interface NobitexStat {
  isClosed?: boolean;
  bestSell?: string | null;
  bestBuy?: string | null;
  latest?: string | null;
  dayChange?: string | null;
}

interface NobitexResponse {
  status?: string;
  stats?: Record<string, NobitexStat>;
}

interface CoinGeckoResponse {
  [id: string]: { usd?: number; usd_24h_change?: number };
}

const CRYPTO_META: Array<{ id: CryptoAssetQuote['id']; cgId: string; symbol: string; nameFa: string; nameEn: string }> = [
  { id: 'usdt', cgId: 'tether', symbol: 'USDT', nameFa: 'تتر', nameEn: 'Tether' },
  { id: 'btc', cgId: 'bitcoin', symbol: 'BTC', nameFa: 'بیت‌کوین', nameEn: 'Bitcoin' },
  { id: 'eth', cgId: 'ethereum', symbol: 'ETH', nameFa: 'اتریوم', nameEn: 'Ethereum' },
  { id: 'ton', cgId: 'the-open-network', symbol: 'TON', nameFa: 'تون‌کوین', nameEn: 'Toncoin' },
  { id: 'sol', cgId: 'solana', symbol: 'SOL', nameFa: 'سولانا', nameEn: 'Solana' },
  { id: 'trx', cgId: 'tron', symbol: 'TRX', nameFa: 'ترون', nameEn: 'TRON' },
];

const COINS_META: Array<{ id: CoinAssetQuote['id']; nameFa: string; nameEn: string }> = [
  { id: 'sekee', nameFa: 'سکه امامی', nameEn: 'Imami Coin' },
  { id: 'sekeb', nameFa: 'بهار آزادی', nameEn: 'Bahar Azadi' },
  { id: 'nim', nameFa: 'نیم‌سکه', nameEn: 'Half Coin' },
  { id: 'rob', nameFa: 'ربع‌سکه', nameEn: 'Quarter Coin' },
  { id: 'gerami', nameFa: 'سکه گرمی', nameEn: 'Gerami Coin' },
];

async function fetchCoins(now: number, tgjuPromise: Promise<TgjuResponse | null>): Promise<MarketSnapshot['coins'] | null> {
  const jsonHeaders = { ...BROWSER_HEADERS, Accept: 'application/json' };
  const tgju = await tgjuPromise;
  const cur = tgju?.current ?? {};
  const missing = COINS_META.filter((c) => !parseNum(cur[c.id]?.p));
  const fallbackRows = new Map<string, { price: number | null; chg: number | null }>();
  if (missing.length) {
    await Promise.allSettled(missing.map(async (c) => {
      const res = await fetchJson<{ data?: unknown[][] }>(`${URLS.tgjuHistory}${c.id}`, jsonHeaders);
      const row = res?.data?.[0];
      if (!row) return;
      const rial = parseNum(String(row[3] ?? row[0] ?? ''));
      const chg = parseNum(String(row[5] ?? ''));
      fallbackRows.set(c.id, { price: rial ? inRange(Math.round(rial / 10), 1_000_000, 1_000_000_000) : null, chg });
    }));
  }
  const items: CoinAssetQuote[] = COINS_META.map((c) => {
    const entry = cur[c.id];
    const rial = parseNum(entry?.p);
    const fb = fallbackRows.get(c.id);
    const priceToman = (rial !== null ? inRange(Math.round(rial / 10), 1_000_000, 1_000_000_000) : null) ?? fb?.price ?? null;
    const dp = typeof entry?.dp === 'number' && entry.dp <= 30 ? (entry.dt === 'low' ? -entry.dp : entry.dp) : (fb?.chg ?? null);
    return { id: c.id, nameFa: c.nameFa, nameEn: c.nameEn, priceToman, change24h: dp };
  });
  if (items.every((i) => i.priceToman === null)) return null;
  return { items, source: 'TGJU', updatedAt: now, status: 'live' };
}

async function fetchCryptoRates(now: number, tgjuPromise?: Promise<TgjuResponse | null>): Promise<MarketSnapshot['crypto'] | null> {
  const jsonHeaders = { ...BROWSER_HEADERS, Accept: 'application/json' };
  type WallexRes = { result?: { symbols?: Record<string, { stats?: Record<string, string | number> }> } };
  type KucoinRes = { data?: { ticker?: Array<{ symbol?: string; last?: string; changeRate?: string }> } };

  const [nbRes, wxRes, kcRes, cgRes] = await Promise.allSettled([
    fetchJson<NobitexResponse>(URLS.nobitexStats, jsonHeaders),
    fetchJson<WallexRes>(URLS.wallexMarkets, jsonHeaders),
    fetchJson<KucoinRes>(URLS.kucoinTickers, jsonHeaders),
    fetchJson<CoinGeckoResponse>(URLS.coinGecko, jsonHeaders),
  ]);

  const stats = nbRes.status === 'fulfilled' && nbRes.value?.status === 'ok' && nbRes.value.stats ? nbRes.value.stats : null;
  const wxSyms = wxRes.status === 'fulfilled' ? wxRes.value?.result?.symbols ?? null : null;
  const kcList = kcRes.status === 'fulfilled' ? kcRes.value?.data?.ticker ?? null : null;
  const gecko = cgRes.status === 'fulfilled' ? cgRes.value : null;
  if (!stats && !wxSyms && !kcList && !gecko) return null;

  const kcMap = new Map((kcList || []).map((t) => [t.symbol || '', t]));
  const usdtRls = parseNum(stats?.['usdt-rls']?.latest);
  const wxUsdtTmn = parseNum(wxSyms?.USDTTMN?.stats?.lastPrice);
  let tgjuUsdToman: number | null = null, tgjuUsdChg: number | null = null;
  if (!usdtRls && !wxUsdtTmn && tgjuPromise) {
    const d = (await tgjuPromise)?.current?.price_dollar_rl;
    const rial = parseNum(d?.p);
    if (rial && rial > 100_000) tgjuUsdToman = Math.round(rial / 10);
    if (typeof d?.dp === 'number' && d.dp <= 30) tgjuUsdChg = d.dt === 'low' ? -d.dp : d.dp;
  }
  const usdtToman = (usdtRls !== null && usdtRls > 0 ? Math.round(usdtRls / 10) : null) ?? (wxUsdtTmn ? Math.round(wxUsdtTmn) : null) ?? tgjuUsdToman;

  const items: CryptoAssetQuote[] = CRYPTO_META.map((coin) => {
    const rls = stats?.[`${coin.id}-rls`], usdt = stats?.[`${coin.id}-usdt`];
    const wxTmn = wxSyms?.[`${coin.symbol}TMN`]?.stats, wxUsd = wxSyms?.[`${coin.symbol}USDT`]?.stats;
    const kc = kcMap.get(`${coin.symbol}-USDT`), cg = gecko?.[coin.cgId];
    const priceUsd = coin.id === 'usdt' ? (cg?.usd ?? 1) : (parseNum(kc?.last) ?? cg?.usd ?? parseNum(wxUsd?.lastPrice) ?? parseNum(usdt?.latest) ?? null);
    const nbToman = parseNum(rls?.latest);
    const priceToman = nbToman !== null ? Math.round(nbToman / 10) : (parseNum(wxTmn?.lastPrice) !== null ? Math.round(parseNum(wxTmn?.lastPrice)!) : (priceUsd !== null && usdtToman ? Math.round(priceUsd * usdtToman) : null));
    const kcChg = parseNum(kc?.changeRate);
    const change24h = parseNum(usdt?.dayChange) ?? parseNum(rls?.dayChange) ?? parseNum(wxUsd?.['24h_ch']) ?? parseNum(wxTmn?.['24h_ch']) ?? (kcChg !== null ? Number((kcChg * 100).toFixed(2)) : null) ?? (typeof cg?.usd_24h_change === 'number' ? Number(cg.usd_24h_change.toFixed(2)) : null) ?? (coin.id === 'usdt' ? tgjuUsdChg : null);
    const bestBuy = coin.id === 'usdt' ? (parseNum(rls?.bestBuy) !== null ? Math.round(parseNum(rls?.bestBuy)! / 10) : parseNum(wxTmn?.askPrice) ? Math.round(parseNum(wxTmn?.askPrice)!) : null) : null;
    const bestSell = coin.id === 'usdt' ? (parseNum(rls?.bestSell) !== null ? Math.round(parseNum(rls?.bestSell)! / 10) : parseNum(wxTmn?.bidPrice) ? Math.round(parseNum(wxTmn?.bidPrice)!) : null) : null;
    return {
      id: coin.id, symbol: coin.symbol, nameFa: coin.nameFa, nameEn: coin.nameEn, priceUsd, priceToman,
      ...(coin.id === 'usdt' ? { bestBuyToman: bestBuy, bestSellToman: bestSell } : {}),
      change24h,
    };
  });

  if (items.every((i) => i.priceUsd === null && i.priceToman === null)) return null;
  const sources = [stats && 'Nobitex', wxSyms && 'Wallex', tgjuUsdToman && 'TGJU', kcList && 'KuCoin', gecko && 'CoinGecko'].filter(Boolean);
  return { items, source: sources.join(' · '), updatedAt: now, status: 'live' };
}

export function createEmptySnapshot(): MarketSnapshot {
  return {
    fetchedAt: 0,
    stale: true,
    dragonSteam: {
      buyToman: null, sellToman: null, stock: null, changePct: null, avgToman: null, minToman: null, maxToman: null, history7d: [],
      sourceUrl: URLS.dragonSteam, updatedAt: null, status: 'unavailable',
    },
    tf2Crypto: {
      buyUsd: null, sellUsd: null, stock: null, spaceLeft: null,
      sourceUrl: URLS.tf2Crypto, updatedAt: null, status: 'unavailable',
    },
    gold: {
      pricePerMgRial: null, pricePerMgToman: null, changePct: null,
      sourceUrl: URLS.digikalaGold, sourceFa: METAL_SOURCES.goldFa, sourceEn: METAL_SOURCES.goldEn,
      updatedAt: null, status: 'unavailable',
    },
    silver: {
      pricePerMgRial: null, pricePerMgToman: null, changePct: null,
      sourceUrl: URLS.digikalaSilver, sourceFa: METAL_SOURCES.silverFa, sourceEn: METAL_SOURCES.silverEn,
      updatedAt: null, status: 'unavailable',
    },
    coins: {
      items: COINS_META.map((c) => ({ id: c.id, nameFa: c.nameFa, nameEn: c.nameEn, priceToman: null, change24h: null })),
      source: 'TGJU', updatedAt: null, status: 'unavailable',
    },
    crypto: {
      items: CRYPTO_META.map((c) => ({
        id: c.id, symbol: c.symbol, nameFa: c.nameFa, nameEn: c.nameEn,
        priceUsd: null, priceToman: null, change24h: null,
      })),
      source: 'Nobitex · CoinGecko',
      updatedAt: null,
      status: 'unavailable',
    },
  };
}

function mergeSection<T extends { status: RateStatus }>(fresh: T | null, prev: T): T {
  if (fresh) return fresh;
  if (prev.status !== 'unavailable') return { ...prev, status: 'cached' };
  return prev;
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
    if ((!forceRefresh && cached.isFresh) || (forceRefresh && age < REFRESH_COOLDOWN_MS)) {
      return { snapshot: cached.snapshot, cacheHit: true };
    }
  }

  const empty = createEmptySnapshot();
  const base: MarketSnapshot = { ...empty, ...cached?.snapshot, coins: cached?.snapshot?.coins ?? empty.coins };
  const tgjuPromise = fetchJson<TgjuResponse>(URLS.tgjuAjax, { ...BROWSER_HEADERS, Accept: 'application/json' });
  const [dsRes, tfRes, metalsRes, coinsRes, cryptoRes] = await Promise.allSettled([
    fetchDragonSteam(now),
    fetchTf2Crypto(now),
    fetchDigikalaMetals(now, tgjuPromise),
    fetchCoins(now, tgjuPromise),
    fetchCryptoRates(now, tgjuPromise),
  ]);

  const dragonSteam = mergeSection(dsRes.status === 'fulfilled' ? dsRes.value : null, base.dragonSteam);
  const tf2Crypto = mergeSection(tfRes.status === 'fulfilled' ? tfRes.value : null, base.tf2Crypto);
  const metals = metalsRes.status === 'fulfilled' ? metalsRes.value : { gold: null, silver: null };
  const gold = mergeSection(metals.gold, base.gold);
  const silver = mergeSection(metals.silver, base.silver);
  const coins = mergeSection(coinsRes.status === 'fulfilled' ? coinsRes.value : null, base.coins);
  const crypto = mergeSection(cryptoRes.status === 'fulfilled' ? cryptoRes.value : null, base.crypto);

  const anyLive = [dragonSteam, tf2Crypto, gold, silver, coins, crypto].some((s) => s.status === 'live');
  const snapshot: MarketSnapshot = {
    fetchedAt: anyLive ? now : (base.fetchedAt || now),
    stale: !anyLive,
    dragonSteam,
    tf2Crypto,
    gold,
    silver,
    coins,
    crypto,
  };

  if (anyLive || !cached) await saveMarketSnapshot(db, snapshot);
  return { snapshot, cacheHit: false };
}

export interface MarketHistoryPoint {
  t: string | number;
  v: number;
  v2?: number | null;
}

export interface MarketHistorySeries {
  asset: string;
  range: string;
  unit: 'toman' | 'usd';
  source: string;
  points: MarketHistoryPoint[];
}

const HISTORY_TTL_MS = 300_000;

export async function getMarketHistory(db: D1Database, rawAsset: string, rawRange: string): Promise<MarketHistorySeries> {
  const coinIds = ['sekee', 'sekeb', 'nim', 'rob', 'gerami']; const asset = ['key_toman', 'gold', 'silver', ...coinIds, 'usdt', 'btc', 'eth', 'ton', 'sol', 'trx'].includes(rawAsset) ? rawAsset : 'btc';
  const range = ['24h', '7d', '30d'].includes(rawRange) ? rawRange : '7d';

  if (asset === 'key_toman') {
    const { snapshot } = await getMarketRates(db, false);
    const pts = (snapshot.dragonSteam.history7d ?? []).map((p) => ({ t: p.t, v: p.buy, v2: p.sell }));
    return { asset, range: '7d', unit: 'toman', source: 'DragonSteam (7d)', points: pts };
  }

  const cacheKey = `market_hist_${asset}_${range}`;
  try {
    const row = await db.prepare('SELECT payload, updated_at FROM market_cache WHERE cache_key = ?').bind(cacheKey).first<{ payload: string; updated_at: number }>();
    if (row?.payload && Date.now() - Number(row.updated_at) < HISTORY_TTL_MS) return JSON.parse(row.payload) as MarketHistorySeries;
  } catch {}

  const nowSec = Math.floor(Date.now() / 1000);
  const spanSec = range === '24h' ? 86_400 : range === '7d' ? 7 * 86_400 : 30 * 86_400;
  const fromSec = nowSec - spanSec;
  const jsonHeaders = { ...BROWSER_HEADERS, Accept: 'application/json' };
  let series: MarketHistorySeries = { asset, range, unit: ['usdt', 'gold', 'silver', ...coinIds].includes(asset) ? 'toman' : 'usd', source: '', points: [] };

  if (asset === 'gold' || asset === 'silver' || coinIds.includes(asset)) {
    const slug = asset === 'gold' ? 'geram18' : asset === 'silver' ? 'silver_999' : asset;
    const div = coinIds.includes(asset) ? 10 : 10_000;
    const res = await fetchJson<{ data?: unknown[][] }>(`${URLS.tgjuHistory}${slug}`, jsonHeaders);
    const limit = range === '30d' ? 30 : 7;
    const pts = (res?.data ?? []).slice(0, limit).map((r): MarketHistoryPoint | null => {
      const rial = parseNum(String(r[3] ?? r[0] ?? ''));
      const val = rial !== null ? Math.round(rial / div) : null;
      return val !== null ? { t: String(r[7] ?? r[6] ?? ''), v: val } : null;
    }).filter((x): x is MarketHistoryPoint => x !== null).reverse();
    series = { asset, range: range === '24h' ? '7d' : range, unit: 'toman', source: 'TGJU', points: pts };
  } else if (asset === 'usdt') {
    const res = range === '30d' ? '1D' : '60';
    const udf = await fetchJson<{ s?: string; t?: number[]; c?: number[] }>(`${URLS.wallexHistory}?symbol=USDTTMN&resolution=${res}&from=${fromSec}&to=${nowSec}`, jsonHeaders);
    if (udf?.s === 'ok' && Array.isArray(udf.t) && Array.isArray(udf.c) && udf.t.length) {
      const step = range === '7d' && udf.t.length > 56 ? Math.ceil(udf.t.length / 56) : 1;
      const pts = udf.t.map((ts, i) => ({ t: ts * 1000, v: Math.round(Number(udf.c![i])) })).filter((p, i) => Number.isFinite(p.v) && i % step === 0);
      series = { asset, range, unit: 'toman', source: 'Wallex', points: pts };
    } else {
      const nbRes = range === '30d' ? 'D' : '60';
      const nb = await fetchJson<{ s?: string; t?: number[]; c?: number[] }>(`https://apiv2.nobitex.ir/market/udf/history?symbol=USDTIRT&resolution=${nbRes}&from=${fromSec}&to=${nowSec}`, jsonHeaders);
      if (nb?.s === 'ok' && Array.isArray(nb.t) && Array.isArray(nb.c) && nb.t.length) {
        const step = range === '7d' && nb.t.length > 56 ? Math.ceil(nb.t.length / 56) : 1;
        const pts = nb.t.map((ts, i) => ({ t: ts * 1000, v: Math.round(Number(nb.c![i])) })).filter((p, i) => Number.isFinite(p.v) && i % step === 0);
        series = { asset, range, unit: 'toman', source: 'Nobitex', points: pts };
      } else {
        const tg = await fetchJson<{ data?: unknown[][] }>(`${URLS.tgjuHistory}price_dollar_rl`, jsonHeaders);
        const pts = (tg?.data ?? []).slice(0, range === '30d' ? 30 : 7).map((r): MarketHistoryPoint | null => {
          const rial = parseNum(String(r[3] ?? r[0] ?? ''));
          return rial !== null ? { t: String(r[7] ?? r[6] ?? ''), v: Math.round(rial / 10) } : null;
        }).filter((x): x is MarketHistoryPoint => x !== null).reverse();
        if (pts.length) series = { asset, range: range === '24h' ? '7d' : range, unit: 'toman', source: 'TGJU', points: pts };
      }
    }
  } else {
    const sym = asset.toUpperCase();
    const kcType = range === '24h' ? '1hour' : range === '7d' ? '4hour' : '1day';
    const kc = await fetchJson<{ code?: string; data?: string[][] }>(`${URLS.kucoinCandles}?type=${kcType}&symbol=${sym}-USDT&startAt=${fromSec}&endAt=${nowSec}`, jsonHeaders);
    if (kc?.code === '200000' && Array.isArray(kc.data) && kc.data.length) {
      series = { asset, range, unit: 'usd', source: 'KuCoin', points: kc.data.map((r) => ({ t: Number(r[0]) * 1000, v: Number(r[2]) })).filter((p) => Number.isFinite(p.v)).reverse() };
    } else {
      const cgId = CRYPTO_META.find((c) => c.id === asset)?.cgId;
      const days = range === '24h' ? '1' : range === '7d' ? '7' : '30';
      const cg = cgId ? await fetchJson<{ prices?: Array<[number, number]> }>(`https://api.coingecko.com/api/v3/coins/${cgId}/market_chart?vs_currency=usd&days=${days}`, jsonHeaders) : null;
      if (cg?.prices?.length) {
        series = { asset, range, unit: 'usd', source: 'CoinGecko', points: cg.prices.map(([ts, val]) => ({ t: ts, v: val })) };
      } else {
        const res = range === '24h' ? '60' : range === '7d' ? '240' : '1D';
        const udf = await fetchJson<{ s?: string; t?: number[]; c?: number[] }>(`${URLS.wallexHistory}?symbol=${sym}USDT&resolution=${res}&from=${fromSec}&to=${nowSec}`, jsonHeaders);
        if (udf?.s === 'ok' && Array.isArray(udf.t) && Array.isArray(udf.c)) {
          series = { asset, range, unit: 'usd', source: 'Wallex', points: udf.t.map((ts, i) => ({ t: ts * 1000, v: Number(udf.c![i]) })).filter((p) => Number.isFinite(p.v)) };
        }
      }
    }
  }

  if (series.points.length) {
    try {
      await db.prepare('INSERT INTO market_cache (cache_key, payload, updated_at) VALUES (?, ?, ?) ON CONFLICT(cache_key) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at')
        .bind(cacheKey, JSON.stringify(series), Date.now()).run();
    } catch {}
  }
  return series;
}