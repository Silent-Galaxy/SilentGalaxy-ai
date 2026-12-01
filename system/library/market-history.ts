import {
  BROWSER_HEADERS, CRYPTO_META, URLS,
  type MarketHistoryPoint, type MarketHistorySeries, type MarketSnapshot,
} from './market-types';
import { fetchJson, parseNum } from './market-utils';

const HISTORY_TTL_MS = 300_000;
const COIN_IDS = ['sekee', 'sekeb', 'nim', 'rob', 'gerami'];

function downsample(pts: MarketHistoryPoint[], max = 56): MarketHistoryPoint[] {
  if (pts.length <= max) return pts;
  const step = Math.ceil((pts.length - 1) / (max - 1));
  const out = pts.filter((_, i) => i % step === 0);
  const last = pts[pts.length - 1];
  if (last && out[out.length - 1] !== last) out.push(last);
  return out;
}

async function fetchUdfPoints(url: string, headers: Record<string, string>, rialToToman = false): Promise<MarketHistoryPoint[]> {
  const udf = await fetchJson<{ s?: string; t?: number[]; c?: number[] }>(url, headers, 6500);
  if (udf?.s !== 'ok' || !Array.isArray(udf.t) || !Array.isArray(udf.c) || !udf.t.length) return [];
  const scale = rialToToman || (Number(udf.c[0]) > 700_000 && url.includes('USDTIRT')) ? 0.1 : 1;
  return udf.t
    .map((ts, i) => ({ t: ts * 1000, v: scale < 1 ? Math.round(Number(udf.c![i]) * scale) : Number(udf.c![i]) }))
    .filter((p) => Number.isFinite(p.t) && Number.isFinite(p.v) && p.v > 0)
    .sort((a, b) => Number(a.t) - Number(b.t));
}

async function fetchKifpoolHistory(sym: string, currency: 'USDT' | 'IRT', range: string, headers: Record<string, string>): Promise<MarketHistoryPoint[]> {
  const period = range === '24h' ? '1h' : range === '7d' ? '4h' : '1D';
  const limit = range === '24h' ? 24 : range === '7d' ? 42 : 30;
  type KfRow = { data_captured_datetime?: string; close?: number | string };
  const raw = await fetchJson<KfRow[] | { data?: KfRow[] }>(`${URLS.kifpoolTickers}${period}?symbol=${sym}&currency=${currency}&limit=${limit}`, headers, 6500);
  const rows = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [];
  return rows
    .map((r) => {
      const t = Date.parse(String(r.data_captured_datetime || ''));
      const val = parseNum(r.close);
      const v = val !== null ? (currency === 'IRT' ? Math.round(val) : val) : NaN;
      return { t, v };
    })
    .filter((p) => Number.isFinite(p.t) && p.t > 0 && Number.isFinite(p.v) && p.v > 0)
    .sort((a, b) => Number(a.t) - Number(b.t));
}

async function fetchTgjuSeries(slug: string, div: number, limit: number, headers: Record<string, string>): Promise<MarketHistoryPoint[]> {
  const res = await fetchJson<{ data?: unknown[][] }>(`${URLS.tgjuHistory}${slug}`, headers, 6500);
  return (res?.data ?? []).slice(0, limit).map((r): MarketHistoryPoint | null => {
    const rial = parseNum(String(r[3] ?? r[0] ?? ''));
    const val = rial !== null ? Math.round(rial / div) : null;
    return val !== null && val > 0 ? { t: String(r[7] ?? r[6] ?? ''), v: val } : null;
  }).filter((x): x is MarketHistoryPoint => x !== null).reverse();
}

export async function fetchAssetHistory(
  db: D1Database,
  rawAsset: string,
  rawRange: string,
  getSnapshot?: () => Promise<MarketSnapshot>,
): Promise<MarketHistorySeries> {
  const valid = ['key_toman', 'gold', 'silver', ...COIN_IDS, 'usdt', 'btc', 'eth', 'ton', 'sol', 'trx'];
  const asset = valid.includes(rawAsset) ? rawAsset : 'btc';
  const range = ['24h', '7d', '30d'].includes(rawRange) ? rawRange : '7d';

  if (asset === 'key_toman') {
    const snap = getSnapshot ? await getSnapshot() : null;
    const pts = (snap?.dragonSteam.history7d ?? []).map((p) => ({ t: p.t, v: p.buy, v2: p.sell }));
    return { asset, range: '7d', unit: 'toman', source: 'DragonSteam (7d)', points: pts };
  }

  const cacheKey = `market_hist_v3_${asset}_${range}`;
  try {
    const row = await db.prepare('SELECT payload, updated_at FROM market_cache WHERE cache_key = ?').bind(cacheKey).first<{ payload: string; updated_at: number }>();
    if (row?.payload && Date.now() - Number(row.updated_at) < HISTORY_TTL_MS) return JSON.parse(row.payload) as MarketHistorySeries;
  } catch {}

  const nowSec = Math.floor(Date.now() / 1000);
  const fromSec = nowSec - (range === '24h' ? 86_400 : range === '7d' ? 7 * 86_400 : 30 * 86_400);
  const jsonHeaders = { ...BROWSER_HEADERS, Accept: 'application/json' };
  let series: MarketHistorySeries = { asset, range, unit: ['usdt', 'gold', 'silver', ...COIN_IDS].includes(asset) ? 'toman' : 'usd', source: '', points: [] };

  if (asset === 'gold' || asset === 'silver' || COIN_IDS.includes(asset)) {
    const slug = asset === 'gold' ? 'geram18' : asset === 'silver' ? 'silver_999' : asset;
    const div = COIN_IDS.includes(asset) ? 10 : 10_000;
    const limit = range === '30d' ? 30 : 7;
    let pts = await fetchTgjuSeries(slug, div, limit, jsonHeaders);
    if (!pts.length && asset === 'silver') pts = await fetchTgjuSeries('silver', div, limit, jsonHeaders);
    series = { asset, range: range === '24h' ? '7d' : range, unit: 'toman', source: 'TGJU', points: pts };
  } else if (asset === 'usdt') {
    const wxPts = await fetchUdfPoints(`${URLS.wallexHistory}?symbol=USDTTMN&resolution=${range === '30d' ? '1D' : '60'}&from=${fromSec}&to=${nowSec}`, jsonHeaders);
    if (wxPts.length) {
      series = { asset, range, unit: 'toman', source: 'Wallex', points: downsample(wxPts.map((p) => ({ ...p, v: Math.round(p.v) }))) };
    } else {
      const kfPts = await fetchKifpoolHistory('USDT', 'IRT', range, jsonHeaders);
      if (kfPts.length) {
        series = { asset, range, unit: 'toman', source: 'Kifpool', points: downsample(kfPts) };
      } else {
        const nbPts = await fetchUdfPoints(`${URLS.nobitexHistory}?symbol=USDTIRT&resolution=${range === '30d' ? 'D' : '60'}&from=${fromSec}&to=${nowSec}`, jsonHeaders);
        if (nbPts.length) {
          series = { asset, range, unit: 'toman', source: 'Nobitex', points: downsample(nbPts.map((p) => ({ ...p, v: Math.round(p.v) }))) };
        } else {
          const tgPts = await fetchTgjuSeries('price_dollar_rl', 10, range === '30d' ? 30 : 7, jsonHeaders);
          if (tgPts.length) series = { asset, range: range === '24h' ? '7d' : range, unit: 'toman', source: 'TGJU', points: tgPts };
        }
      }
    }
  } else {
    const syms = asset === 'ton' ? ['GRAM', 'TON'] : [asset.toUpperCase()];
    const bbIv = range === '24h' ? '60' : range === '7d' ? '240' : 'D';
    const limit = range === '24h' ? 24 : range === '7d' ? 42 : 30;
    const cgId = CRYPTO_META.find((c) => c.id === asset)?.cgId;

    const tryFetch = async (fn: (sym: string) => Promise<MarketHistorySeries | null>): Promise<MarketHistorySeries | null> => {
      for (const sym of syms) {
        const hit = await fn(sym);
        if (hit?.points.length) return hit;
      }
      return null;
    };

    const found = await tryFetch(async (sym) => {
      const bb = await fetchJson<{ retCode?: number; result?: { list?: string[][] } }>(`${URLS.bybitKline}?category=spot&symbol=${sym}USDT&interval=${bbIv}&limit=${limit}`, jsonHeaders, 4500);
      if (bb?.retCode !== 0 || !bb.result?.list?.length) return null;
      return { asset, range, unit: 'usd', source: 'Bybit', points: bb.result.list.map((r) => ({ t: Number(r[0]), v: Number(r[4]) })).filter((p) => Number.isFinite(p.t) && Number.isFinite(p.v)).sort((a, b) => Number(a.t) - Number(b.t)) };
    })
      ?? await tryFetch(async (sym) => {
        const pts = await fetchKifpoolHistory(sym, 'USDT', range, jsonHeaders);
        return pts.length ? { asset, range, unit: 'usd', source: 'Kifpool', points: pts } : null;
      })
      ?? await tryFetch(async (sym) => {
        const kc = await fetchJson<{ code?: string; data?: string[][] }>(`${URLS.kucoinCandles}?type=${range === '24h' ? '1hour' : range === '7d' ? '4hour' : '1day'}&symbol=${sym}-USDT&startAt=${fromSec}&endAt=${nowSec}`, jsonHeaders, 4500);
        if (kc?.code !== '200000' || !kc.data?.length) return null;
        return { asset, range, unit: 'usd', source: 'KuCoin', points: kc.data.map((r) => ({ t: Number(r[0]) * 1000, v: Number(r[2]) })).filter((p) => Number.isFinite(p.v)).sort((a, b) => Number(a.t) - Number(b.t)) };
      })
      ?? await (async (): Promise<MarketHistorySeries | null> => {
        const cg = cgId ? await fetchJson<{ prices?: Array<[number, number]> }>(`https://api.coingecko.com/api/v3/coins/${cgId}/market_chart?vs_currency=usd&days=${range === '24h' ? '1' : range === '7d' ? '7' : '30'}`, jsonHeaders, 4500) : null;
        return cg?.prices?.length ? { asset, range, unit: 'usd', source: 'CoinGecko', points: downsample(cg.prices.map(([t, v]) => ({ t, v })), 64) } : null;
      })()
      ?? await tryFetch(async (sym) => {
        const pts = await fetchUdfPoints(`${URLS.wallexHistory}?symbol=${sym}USDT&resolution=${range === '24h' ? '60' : range === '7d' ? '240' : '1D'}&from=${fromSec}&to=${nowSec}`, jsonHeaders);
        return pts.length ? { asset, range, unit: 'usd', source: 'Wallex', points: pts } : null;
      })
      ?? await tryFetch(async (sym) => {
        const pts = await fetchUdfPoints(`${URLS.nobitexHistory}?symbol=${sym}USDT&resolution=${range === '24h' ? '60' : range === '7d' ? '240' : 'D'}&from=${fromSec}&to=${nowSec}`, jsonHeaders);
        return pts.length ? { asset, range, unit: 'usd', source: 'Nobitex', points: pts } : null;
      });
    if (found) series = found;
  }

  if (series.points.length) {
    try {
      await db.prepare('INSERT INTO market_cache (cache_key, payload, updated_at) VALUES (?, ?, ?) ON CONFLICT(cache_key) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at')
        .bind(cacheKey, JSON.stringify(series), Date.now()).run();
    } catch {}
  }
  return series;
}