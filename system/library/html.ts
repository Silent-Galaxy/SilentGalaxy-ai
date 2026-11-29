import type { ProjectMetrics, ProjectStatus } from '../types';

const ESC_MAP: Record<string, string> = {
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
};

export const e = (val: unknown): string =>
  String(val ?? '').replace(/[&<>"']/g, (ch) => ESC_MAP[ch] ?? ch);

export const nl2br = (val: string | null | undefined): string =>
  e(val).replace(/\r?\n/g, '<br>');

export function sanitizeHttpUrl(raw: unknown): string | null {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  try {
    const u = new URL(s);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
}

export function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq > 0) {
      const k = part.slice(0, eq).trim();
      const v = part.slice(eq + 1).trim();
      try { out[k] = decodeURIComponent(v); } catch { out[k] = v; }
    }
  }
  return out;
}

export function parsePipedLines(raw: string | null): { name: string; link: string }[] {
  if (!raw) return [];
  return raw
    .split('\n')
    .map((line) => {
      const idx = line.indexOf('|');
      if (idx <= 0) return null;
      const name = line.slice(0, idx).trim();
      const link = line.slice(idx + 1).trim();
      return name && link ? { name, link } : null;
    })
    .filter((x): x is { name: string; link: string } => x !== null);
}

export const htmlRes = (body: string, status = 200, headers: HeadersInit = {}): Response =>
  new Response(body, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      ...headers,
    },
  });

export const jsonRes = (data: unknown, status = 200): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff' },
  });

export const redirectRes = (location: string, cookie?: string): Response => {
  const headers = new Headers({ Location: location });
  if (cookie) headers.set('Set-Cookie', cookie);
  return new Response(null, { status: 303, headers });
};

export const splitTags = (raw: string | null | undefined): string[] =>
  (raw ?? '').split(',').map((s) => s.trim()).filter(Boolean);

export interface ParsedLinkItem {
  emoji: string;
  name: string;
  note: string;
  link: string;
  source: string;
  isUrl: boolean;
}

function detectLinkEmoji(name: string, link: string, onlyHttp: boolean): string {
  const s = `${name} ${link}`.toLowerCase();
  if (s.includes('youtube') || s.includes('youtu.be') || s.includes('یوتیوب') || s.includes('يوتيوب')) return '📺';
  if (s.includes('t.me') || s.includes('telegram') || s.includes('تلگرام')) return '✈️';
  if (s.includes('instagram') || s.includes('اینستا')) return '📸';
  if (s.includes('github') || s.includes('گیت')) return '🐙';
  if (s.includes('linkedin') || s.includes('لینکدین')) return '💼';
  if (s.includes('twitter') || s.includes('x.com') || s.includes('توییتر') || s.includes('ایکس')) return '𝕏';
  if (s.includes('discord') || s.includes('دیسکورد')) return '🎮';
  if (s.includes('aparat') || s.includes('آپارات')) return '🎬';
  if (s.includes('twitch') || s.includes('توییچ')) return '🟣';
  if (s.includes('spotify') || s.includes('اسپاتیفای')) return '🎧';
  if (s.includes('eitaa') || s.includes('rubika') || s.includes('bale') || s.includes('ایتا') || s.includes('روبیکا') || s.includes('بله')) return '💬';
  if (s.includes('zarin') || s.includes('hamibash') || s.includes('coffe') || s.includes('buymeacoffee') || s.includes('ko-fi') || s.includes('patreon') || s.includes('دونیت') || s.includes('حمایت')) return '☕';
  if (s.includes('usdt') || s.includes('tether') || s.includes('tron') || s.includes('trc') || s.includes('btc') || s.includes('ton') || s.includes('eth') || s.includes('wallet') || s.includes('تتر') || s.includes('ولت') || s.includes('ارز')) return '💎';
  if (s.includes('کارت') || s.includes('شبا') || s.includes('بانک') || s.includes('card') || s.includes('iban')) return '💳';
  return onlyHttp ? '🌐' : '☕';
}

function extractLinkSource(rawLink: string): { isUrl: boolean; source: string; safeUrl: string | null } {
  const safeUrl = sanitizeHttpUrl(rawLink);
  if (!safeUrl) return { isUrl: false, source: '', safeUrl: null };
  try {
    return { isUrl: true, source: new URL(safeUrl).hostname.replace(/^www\./i, ''), safeUrl };
  } catch {
    return { isUrl: true, source: '', safeUrl };
  }
}

export function parseLines(raw: string | null | undefined, onlyHttp = false): ParsedLinkItem[] {
  if (!raw) return [];
  return raw
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return null;
      const parts = trimmed.split('|').map((p) => p.trim());
      if (parts.length < 2) return null;

      let emoji = '';
      let name = '';
      let note = '';
      let rawLink = '';
      if (parts.length === 2) {
        name = parts[0] ?? '';
        rawLink = parts[1] ?? '';
      } else if (parts.length === 3) {
        emoji = parts[0] ?? '';
        name = parts[1] ?? '';
        rawLink = parts[2] ?? '';
      } else {
        emoji = parts[0] ?? '';
        name = parts[1] ?? '';
        note = parts[2] ?? '';
        rawLink = parts.slice(3).join(' | ').trim();
      }

      if (!name || !rawLink) return null;
      const { isUrl, source, safeUrl } = extractLinkSource(rawLink);
      const link = onlyHttp ? safeUrl : (safeUrl ?? rawLink);
      if (!link) return null;

      return { emoji: emoji || detectLinkEmoji(name, link, onlyHttp), name, note, link, source, isUrl };
    })
    .filter((x): x is ParsedLinkItem => x !== null);
}

export function calcProjectMetrics(
  baseHours: number,
  status: ProjectStatus,
  stages: readonly { is_completed: number; hours_spent: number }[],
): ProjectMetrics {
  const total = stages.length;
  const done = stages.filter((s) => s.is_completed === 1).length;
  const hours = stages.reduce((sum, s) => sum + Number(s.hours_spent), Number(baseHours));
  const progress = total > 0 ? Math.round((done / total) * 100) : (status === 'completed' ? 100 : 0);
  return { progress, done, total, total_hours: Math.round(hours * 100) / 100, status };
}