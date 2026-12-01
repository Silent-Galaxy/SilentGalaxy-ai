import {
  BROWSER_HEADERS, COINS_META, CRYPTO_META, URLS,
  type CoinAssetQuote, type CryptoAssetQuote, type MarketSnapshot,
} from './market-types';
import { fetchJson, inRange, median, parseNum, posNum, type TgjuResponse } from './market-utils';

interface KifpoolSpot {
  symbol?: string; price?: number | string; priceBuyIRT?: number | string;
  priceSellIRT?: number | string; priceChangePercent?: number | string;
}
interface NobitexStat { bestSell?: string | null; bestBuy?: string | null; latest?: string | null; dayChange?: string | null }
interface NobitexResponse { status?: string; stats?: Record<string, NobitexStat> }
interface CoinGeckoResponse { [id: string]: { usd?: number; usd_24h_change?: number } }
type WallexRes = { result?: { symbols?: Record<string, { stats?: Record<string, string | number> }> } };
type BybitTicker = { symbol?: string; lastPrice?: string; price24hPcnt?: string };
type BybitRes = { retCode?: number; result?: { list?: BybitTicker[] } };
type KucoinRes = { data?: { ticker?: Array<{ symbol?: string; last?: string; changeRate?: string }> } };
type GateTicker = { currency_pair?: string; last?: string; change_percentage?: string };

function toKifpoolMap(raw: unknown): Map<string, KifpoolSpot> | null {
  if (!raw || typeof raw !== 'object') return null;
  const rows: KifpoolSpot[] = Array.isArray(raw)
    ? raw
    : Array.isArray((raw as { data?: unknown }).data)
      ? (raw as { data: KifpoolSpot[] }).data
      : Object.entries(raw as Record<string, KifpoolSpot>).map(([k, v]) => ({ symbol: v?.symbol || k, ...v }));
  const map = new Map<string, KifpoolSpot>();
  for (const item of rows) {
    const sym = String(item?.symbol || '').trim().toUpperCase();
    if (sym && item && typeof item === 'object') map.set(sym, item);
  }
  return map.size ? map : null;
}

export async function fetchCoins(now: number, tgjuPromise: Promise<TgjuResponse | null>): Promise<MarketSnapshot['coins'] | null> {
  const jsonHeaders = { ...BROWSER_HEADERS, Accept: 'application/json' };
  const cur = (await tgjuPromise)?.current ?? {};
  const missing = COINS_META.filter((c) => !inRange(posNum(cur[c.id]?.p), 10_000_000, 10_000_000_000));
  const fallbackRows = new Map<string, { price: number | null; chg: number | null }>();
  if (missing.length) {
    await Promise.allSettled(missing.map(async (c) => {
      const res = await fetchJson<{ data?: unknown[][] }>(`${URLS.tgjuHistory}${c.id}`, jsonHeaders, 6000);
      const row = res?.data?.[0];
      if (!row) return;
      const rial = posNum(String(row[3] ?? row[0] ?? ''));
      const chg = inRange(parseNum(String(row[5] ?? '')), -30, 30);
      fallbackRows.set(c.id, { price: rial ? inRange(Math.round(rial / 10), 1_000_000, 1_000_000_000) : null, chg });
    }));
  }
  const items: CoinAssetQuote[] = COINS_META.map((c) => {
    const entry = cur[c.id];
    const rial = posNum(entry?.p);
    const fb = fallbackRows.get(c.id);
    const priceToman = (rial !== null ? inRange(Math.round(rial / 10), 1_000_000, 1_000_000_000) : null) ?? fb?.price ?? null;
    const dp = typeof entry?.dp === 'number' && entry.dp <= 30 ? (entry.dt === 'low' ? -entry.dp : entry.dp) : (fb?.chg ?? null);
    return { id: c.id, nameFa: c.nameFa, nameEn: c.nameEn, priceToman, change24h: dp };
  });
  return items.every((i) => i.priceToman === null) ? null : { items, source: 'TGJU', updatedAt: now, status: 'live' };
}

export async function fetchCryptoRates(
  now: number,
  tgjuPromise?: Promise<TgjuResponse | null>,
): Promise<{ crypto: MarketSnapshot['crypto']; usdToman: number | null } | null> {
  const jsonHeaders = { ...BROWSER_HEADERS, Accept: 'application/json' };
  const [kfRes, nbRes, wxRes, bbRes, kcRes, cgRes, gtRes, tgjuRes] = await Promise.allSettled([
    fetchJson<unknown>(URLS.kifpoolSpot, jsonHeaders, 4500),
    fetchJson<NobitexResponse>(URLS.nobitexStats, jsonHeaders, 4500),
    fetchJson<WallexRes>(URLS.wallexMarkets, jsonHeaders, 4500),
    fetchJson<BybitRes>(URLS.bybitTickers, jsonHeaders, 4500),
    fetchJson<KucoinRes>(URLS.kucoinTickers, jsonHeaders, 4500),
    fetchJson<CoinGeckoResponse>(URLS.coinGecko, jsonHeaders, 4000),
    fetchJson<GateTicker[]>(URLS.gateGram, jsonHeaders, 4500),
    tgjuPromise ?? Promise.resolve(null),
  ]);

  const kfMap = kfRes.status === 'fulfilled' ? toKifpoolMap(kfRes.value) : null;
  const stats = nbRes.status === 'fulfilled' && nbRes.value?.status === 'ok' && nbRes.value.stats ? nbRes.value.stats : null;
  const wxSyms = wxRes.status === 'fulfilled' ? wxRes.value?.result?.symbols ?? null : null;
  const bbList = bbRes.status === 'fulfilled' && bbRes.value?.retCode === 0 ? bbRes.value.result?.list ?? null : null;
  const kcList = kcRes.status === 'fulfilled' ? kcRes.value?.data?.ticker ?? null : null;
  const gecko = cgRes.status === 'fulfilled' ? cgRes.value : null;
  const gateGram = gtRes.status === 'fulfilled' && Array.isArray(gtRes.value) ? gtRes.value.find((g) => g.currency_pair === 'GRAM_USDT') : undefined;

  const tgjuDollar = tgjuRes.status === 'fulfilled' ? tgjuRes.value?.current?.price_dollar_rl : undefined;
  const tgjuRial = posNum(tgjuDollar?.p);
  const tgjuUsdToman = tgjuRial && tgjuRial > 100_000 ? Math.round(tgjuRial / 10) : null;
  const tgjuUsdChg = typeof tgjuDollar?.dp === 'number' && tgjuDollar.dp <= 30 ? (tgjuDollar.dt === 'low' ? -tgjuDollar.dp : tgjuDollar.dp) : null;
  if (!kfMap && !stats && !wxSyms && !bbList && !kcList && !gecko && !gateGram && !tgjuUsdToman) return null;

  const bbMap = new Map((bbList || []).map((t) => [t.symbol || '', t]));
  const kcMap = new Map((kcList || []).map((t) => [t.symbol || '', t]));
  const nbUsdtRls = posNum(stats?.['usdt-rls']?.latest);
  const nbUsdtToman = nbUsdtRls ? Math.round(nbUsdtRls / 10) : null;
  const kfUsdt = kfMap?.get('USDT');
  const kfUsdtToman = inRange(posNum(kfUsdt?.priceBuyIRT) ?? posNum(kfUsdt?.priceSellIRT), 20_000, 2_000_000);
  const wxUsdtToman = inRange(posNum(wxSyms?.USDTTMN?.stats?.lastPrice), 20_000, 2_000_000);
  const usdtPool = [nbUsdtToman, kfUsdtToman, wxUsdtToman].filter((n): n is number => n !== null);
  const usdtToman = usdtPool.length ? Math.round(median(usdtPool)!) : tgjuUsdToman;

  const items: CryptoAssetQuote[] = CRYPTO_META.map((coin) => {
    const syms = coin.id === 'ton' ? ['GRAM', 'TON'] : [coin.symbol];
    const nbKeys = coin.id === 'ton' ? ['gram', 'ton'] : [coin.id];
    const kf = syms.map((s) => kfMap?.get(s)).find(Boolean);
    const rls = nbKeys.map((k) => stats?.[`${k}-rls`]).find(Boolean);
    const usdt = nbKeys.map((k) => stats?.[`${k}-usdt`]).find(Boolean);
    const wxTmn = syms.map((s) => wxSyms?.[`${s}TMN`]?.stats).find(Boolean);
    const wxUsd = syms.map((s) => wxSyms?.[`${s}USDT`]?.stats).find(Boolean);
    const bb = syms.map((s) => bbMap.get(`${s}USDT`)).find(Boolean);
    const kc = syms.map((s) => kcMap.get(`${s}-USDT`)).find(Boolean);
    const cg = gecko?.[coin.cgId];
    const gt = coin.id === 'ton' ? gateGram : undefined;

    const rawUsd = coin.id === 'usdt'
      ? (inRange(posNum(kf?.price) ?? posNum(cg?.usd), 0.9, 1.1) ?? 1)
      : median([posNum(bb?.lastPrice), posNum(kc?.last), posNum(gt?.last), posNum(kf?.price), posNum(cg?.usd), posNum(wxUsd?.lastPrice), posNum(usdt?.latest)].filter((n): n is number => n !== null));

    const nbToman = posNum(rls?.latest) ? Math.round(posNum(rls?.latest)! / 10) : null;
    const kfToman = posNum(kf?.priceBuyIRT) ? Math.round(posNum(kf?.priceBuyIRT)!) : (posNum(kf?.priceSellIRT) ? Math.round(posNum(kf?.priceSellIRT)!) : null);
    const wxToman = posNum(wxTmn?.lastPrice) ? Math.round(posNum(wxTmn?.lastPrice)!) : null;
    const tomanPool = [nbToman, kfToman, wxToman].filter((n): n is number => n !== null);
    const priceToman = coin.id === 'usdt' ? usdtToman : (tomanPool.length ? Math.round(median(tomanPool)!) : (rawUsd !== null && usdtToman ? Math.round(rawUsd * usdtToman) : null));
    const priceUsd = rawUsd ?? (priceToman !== null && usdtToman ? Number((priceToman / usdtToman).toFixed(priceToman / usdtToman >= 1 ? 2 : 4)) : null);

    const bbPct = parseNum(bb?.price24hPcnt), kcPct = parseNum(kc?.changeRate);
    const change24h = inRange(parseNum(kf?.priceChangePercent), -95, 250)
      ?? (bbPct !== null ? inRange(Number((bbPct * 100).toFixed(2)), -95, 250) : null)
      ?? (kcPct !== null ? inRange(Number((kcPct * 100).toFixed(2)), -95, 250) : null)
      ?? inRange(parseNum(gt?.change_percentage), -95, 250)
      ?? (typeof cg?.usd_24h_change === 'number' ? inRange(Number(cg.usd_24h_change.toFixed(2)), -95, 250) : null)
      ?? inRange(parseNum(usdt?.dayChange) ?? parseNum(rls?.dayChange), -95, 250)
      ?? inRange(parseNum(wxUsd?.['24h_ch']) ?? parseNum(wxTmn?.['24h_ch']), -95, 250)
      ?? (coin.id === 'usdt' ? tgjuUsdChg : null);

    const bestBuy = coin.id === 'usdt' ? (posNum(rls?.bestBuy) ? Math.round(posNum(rls?.bestBuy)! / 10) : kfUsdtToman ?? (posNum(wxTmn?.askPrice) ? Math.round(posNum(wxTmn?.askPrice)!) : null)) : null;
    const bestSell = coin.id === 'usdt' ? (posNum(rls?.bestSell) ? Math.round(posNum(rls?.bestSell)! / 10) : inRange(posNum(kfUsdt?.priceSellIRT), 20_000, 2_000_000) ?? (posNum(wxTmn?.bidPrice) ? Math.round(posNum(wxTmn?.bidPrice)!) : null)) : null;
    return {
      id: coin.id, symbol: coin.symbol, nameFa: coin.nameFa, nameEn: coin.nameEn, priceUsd, priceToman,
      ...(coin.id === 'usdt' ? { bestBuyToman: bestBuy ? Math.round(bestBuy) : null, bestSellToman: bestSell ? Math.round(bestSell) : null } : {}),
      change24h,
    };
  });

  if (items.every((i) => i.priceUsd === null && i.priceToman === null)) return null;
  const sources = [kfMap && 'Kifpool', stats && 'Nobitex', wxSyms && 'Wallex', bbList && 'Bybit', kcList && 'KuCoin', gateGram && 'Gate.io', gecko && 'CoinGecko', tgjuUsdToman && 'TGJU'].filter(Boolean);
  return { crypto: { items, source: sources.join(' · '), updatedAt: now, status: 'live' }, usdToman: tgjuUsdToman };
}