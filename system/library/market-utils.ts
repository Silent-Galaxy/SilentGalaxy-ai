import { BROWSER_HEADERS, URLS, type GlobalMetalsQuote } from './market-types';

export const UPSTREAM_TIMEOUT_MS = 5000;
export interface TgjuEntry { p?: string; dp?: number; dt?: string }
export interface TgjuResponse { current?: Record<string, TgjuEntry> }

export function normalizeDigits(raw: string): string {
  return raw
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/٬/g, ',').replace(/٫/g, '.').replace(/٪/g, '%').replace(/[\u200c\u200f\u00a0]/g, ' ');
}

export function parseNum(raw: string | number | null | undefined): number | null {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  if (!raw) return null;
  const match = normalizeDigits(String(raw)).replace(/,/g, '').trim().match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const num = Number(match[0]);
  return Number.isFinite(num) ? num : null;
}

export const inRange = (n: number | null, min: number, max: number): number | null => (n !== null && n >= min && n <= max ? n : null);
export const posNum = (raw: string | number | null | undefined): number | null => { const n = parseNum(raw); return n !== null && n > 0 ? n : null; };

export function median(values: number[]): number | null {
  if (!values.length) return null;
  if (values.length <= 2) return values[0] ?? null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const m = sorted[mid];
  const prev = sorted[mid - 1];
  return m === undefined ? null : (sorted.length % 2 || prev === undefined ? m : (prev + m) / 2);
}

export function htmlToText(html: string): string {
  return normalizeDigits(
    html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&zwnj;|&#8204;|&#x200c;/gi, ' ').replace(/&amp;/g, '&'),
  ).replace(/\s+/g, ' ').trim();
}

export const unescapeJsonLike = (html: string): string => normalizeDigits(html.replace(/\\"/g, '"').replace(/\\\\/g, '\\'));

export function extractJsonNum(haystack: string, keys: string[], min: number, max: number): number | null {
  for (const key of keys) {
    const m = haystack.match(new RegExp(`"${key}"\\s*:\\s*"?(-?\\d+(?:\\.\\d+)?)"?`, 'i'));
    const val = inRange(parseNum(m?.[1]), min, max);
    if (val !== null) return val;
  }
  return null;
}

export async function fetchText(url: string, headers: Record<string, string> = BROWSER_HEADERS, timeoutMs = UPSTREAM_TIMEOUT_MS): Promise<string | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers, signal: ctrl.signal, redirect: 'follow' });
    return res.ok ? await res.text() : null;
  } catch { return null; } finally { clearTimeout(timer); }
}

export async function fetchJson<T>(url: string, headers: Record<string, string> = { Accept: 'application/json' }, timeoutMs = UPSTREAM_TIMEOUT_MS): Promise<T | null> {
  const txt = await fetchText(url, headers, timeoutMs);
  if (!txt) return null;
  try { return JSON.parse(txt) as T; } catch { return null; }
}

export async function fetchTgjuFeed(headers: Record<string, string>): Promise<TgjuResponse | null> {
  const primary = await fetchJson<TgjuResponse>(URLS.tgjuAjax, headers, 3500);
  if (primary?.current) return primary;
  const mirror = await fetchJson<TgjuResponse>(URLS.tgjuAjaxMirror, headers, 3500);
  return mirror?.current ? mirror : null;
}

export async function fetchGlobalMetals(now: number, headers: Record<string, string>): Promise<GlobalMetalsQuote | null> {
  type DbXRates = { items?: Array<{ xauPrice?: number; xagPrice?: number; pcXau?: number; pcXag?: number }> };
  type GoldApi = { price?: number };
  const gp = await fetchJson<DbXRates>(URLS.goldPriceOrg, headers, 3500);
  const item = gp?.items?.[0];
  let goldOzUsd = inRange(posNum(item?.xauPrice), 500, 20_000);
  let silverOzUsd = inRange(posNum(item?.xagPrice), 5, 500);
  const goldChangePct = inRange(parseNum(item?.pcXau), -30, 30);
  const silverChangePct = inRange(parseNum(item?.pcXag), -30, 30);
  let source = 'GoldPrice';
  if (goldOzUsd === null || silverOzUsd === null) {
    const [xauRes, xagRes] = await Promise.all([
      goldOzUsd === null ? fetchJson<GoldApi>(URLS.goldApiXau, headers, 3500) : Promise.resolve(null),
      silverOzUsd === null ? fetchJson<GoldApi>(URLS.goldApiXag, headers, 3500) : Promise.resolve(null),
    ]);
    goldOzUsd = goldOzUsd ?? inRange(posNum(xauRes?.price), 500, 20_000);
    silverOzUsd = silverOzUsd ?? inRange(posNum(xagRes?.price), 5, 500);
    if (goldOzUsd !== null || silverOzUsd !== null) source = 'Gold-API';
  }
  if (goldOzUsd === null && silverOzUsd === null) return null;
  return { goldOzUsd, silverOzUsd, goldChangePct, silverChangePct, source, updatedAt: now };
}