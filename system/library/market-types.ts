export type RateStatus = 'live' | 'cached' | 'unavailable';

export interface KeyTomanRate {
  buyToman: number | null; sellToman: number | null; stock: number | null;
  changePct: number | null; avgToman: number | null; minToman: number | null; maxToman: number | null;
  history7d?: Array<{ t: string; buy: number; sell: number | null }>;
  sourceUrl: string; updatedAt: number | null; status: RateStatus;
}

export interface KeyCryptoRate {
  buyUsd: number | null; sellUsd: number | null; stock: number | null; spaceLeft: number | null;
  sourceUrl: string; updatedAt: number | null; status: RateStatus;
}

export interface DigikalaMetalQuote {
  pricePerMgRial: number | null; pricePerMgToman: number | null; changePct: number | null;
  sourceUrl: string; sourceFa: string; sourceEn: string; updatedAt: number | null; status: RateStatus;
}

export interface GlobalMetalsQuote {
  goldOzUsd: number | null; silverOzUsd: number | null;
  goldChangePct: number | null; silverChangePct: number | null;
  source: string; updatedAt: number | null;
}

export interface CryptoAssetQuote {
  id: 'usdt' | 'btc' | 'eth' | 'ton' | 'sol' | 'trx';
  symbol: string; nameFa: string; nameEn: string;
  priceUsd: number | null; priceToman: number | null;
  bestBuyToman?: number | null; bestSellToman?: number | null; change24h: number | null;
}

export interface CoinAssetQuote {
  id: 'sekee' | 'sekeb' | 'nim' | 'rob' | 'gerami';
  nameFa: string; nameEn: string; priceToman: number | null; change24h: number | null;
}

export interface MarketSnapshot {
  fetchedAt: number; stale: boolean; usdToman?: number | null;
  dragonSteam: KeyTomanRate; tf2Crypto: KeyCryptoRate;
  gold: DigikalaMetalQuote; silver: DigikalaMetalQuote; globalMetals?: GlobalMetalsQuote;
  coins: { items: CoinAssetQuote[]; source: string; updatedAt: number | null; status: RateStatus };
  crypto: { items: CryptoAssetQuote[]; source: string; updatedAt: number | null; status: RateStatus };
}

export interface MarketHistoryPoint { t: string | number; v: number; v2?: number | null; }
export interface MarketHistorySeries { asset: string; range: string; unit: 'toman' | 'usd'; source: string; points: MarketHistoryPoint[]; }

export const URLS = {
  dragonSteam: 'https://dragonsteam.net/tf2/mann-co-supply-crate-key',
  tf2Crypto: 'https://tf2crypto.com/', tf2CryptoData: 'https://tf2crypto.com/__data.json',
  digikalaGold: 'https://www.digikala.com/wealth/landing/digital-gold/',
  digikalaSilver: 'https://www.digikala.com/wealth/landing/digital-silver/',
  wallGold: 'https://api.wallgold.ir/api/v1/markets',
  tgjuAjax: 'https://call4.tgju.org/ajax.json', tgjuAjaxMirror: 'https://call5.tgju.org/ajax.json',
  tgjuHistory: 'https://api.tgju.org/v1/market/indicator/summary-table-data/',
  goldPriceOrg: 'https://data-asg.goldprice.org/dbXRates/USD',
  goldApiXau: 'https://api.gold-api.com/price/XAU', goldApiXag: 'https://api.gold-api.com/price/XAG',
  kifpoolSpot: 'https://api.kifpool.app/api/spot/price?symbol=USDT,BTC,ETH,GRAM,TON,SOL,TRX',
  kifpoolTickers: 'https://api.kifpool.app/api/spot/tickers/',
  nobitexStats: 'https://apiv2.nobitex.ir/market/stats?srcCurrency=usdt,btc,eth,gram,ton,sol,trx&dstCurrency=rls,usdt',
  nobitexHistory: 'https://apiv2.nobitex.ir/market/udf/history',
  wallexMarkets: 'https://api.wallex.ir/v1/markets', wallexHistory: 'https://api.wallex.ir/v1/udf/history',
  bybitTickers: 'https://api.bybit.com/v5/market/tickers?category=spot',
  bybitKline: 'https://api.bybit.com/v5/market/kline',
  gateGram: 'https://api.gateio.ws/api/v4/spot/tickers?currency_pair=GRAM_USDT',
  kucoinTickers: 'https://api.kucoin.com/api/v1/market/allTickers',
  kucoinCandles: 'https://api.kucoin.com/api/v1/market/candles',
  coinGecko: 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,tether,the-open-network,solana,tron&vs_currencies=usd&include_24hr_change=true',
} as const;

export const CRYPTO_META: Array<{ id: CryptoAssetQuote['id']; cgId: string; symbol: string; nameFa: string; nameEn: string }> = [
  { id: 'usdt', cgId: 'tether', symbol: 'USDT', nameFa: 'تتر', nameEn: 'Tether' },
  { id: 'btc', cgId: 'bitcoin', symbol: 'BTC', nameFa: 'بیت‌کوین', nameEn: 'Bitcoin' },
  { id: 'eth', cgId: 'ethereum', symbol: 'ETH', nameFa: 'اتریوم', nameEn: 'Ethereum' },
  { id: 'ton', cgId: 'the-open-network', symbol: 'TON', nameFa: 'تون‌کوین', nameEn: 'Toncoin' },
  { id: 'sol', cgId: 'solana', symbol: 'SOL', nameFa: 'سولانا', nameEn: 'Solana' },
  { id: 'trx', cgId: 'tron', symbol: 'TRX', nameFa: 'ترون', nameEn: 'TRON' },
];

export const COINS_META: Array<{ id: CoinAssetQuote['id']; nameFa: string; nameEn: string }> = [
  { id: 'sekee', nameFa: 'سکه امامی', nameEn: 'Imami Coin' },
  { id: 'sekeb', nameFa: 'بهار آزادی', nameEn: 'Bahar Azadi' },
  { id: 'nim', nameFa: 'نیم‌سکه', nameEn: 'Half Coin' },
  { id: 'rob', nameFa: 'ربع‌سکه', nameEn: 'Quarter Coin' },
  { id: 'gerami', nameFa: 'سکه گرمی', nameEn: 'Gerami Coin' },
];

export const METAL_SOURCES = {
  goldFa: 'تأمین‌کنندگان مورد تأیید اتحادیه طلا و جواهر تهران · پشتوانه بانک کارگشایی',
  goldEn: 'Tehran Gold & Jewelry Union suppliers · Bank Kargoshaei custody',
  silverFa: 'تأمین‌کنندگان مورد تأیید اتحادیه تهران و بورس کالا · پشتوانه بانک کارگشایی',
  silverEn: 'Tehran Union suppliers & Mercantile Exchange · Bank Kargoshaei',
} as const;

export const BROWSER_HEADERS: Record<string, string> = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'fa-IR,fa;q=0.9,en-US;q=0.8,en;q=0.7',
};