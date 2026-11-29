import { sha256Hex } from '../../system/library/crypto';
import type { AdminLoginRecord, AnalyticsStats } from '../../system/types';

const BOT_RE = /bot|crawl|spider|slurp|curl|wget|python|fetch|lighthouse|headless|preview|whatsapp|telegrambot/i;

let hasVisitorKeyCol: boolean | null = null;

export async function recordVisit(db: D1Database, req: Request): Promise<string | null> {
  if ((req.headers.get('Cookie') || '').includes('sg_v_unique=1')) return null;

  const purpose = (req.headers.get('Sec-Purpose') ?? req.headers.get('Purpose') ?? '').toLowerCase();
  if (purpose.includes('prefetch') || purpose.includes('prerender')) return null;

  const accept = req.headers.get('Accept') ?? '';
  if (accept && !accept.includes('text/html')) return null;

  const ua = req.headers.get('User-Agent') ?? '';
  if (!ua || BOT_RE.test(ua)) return null;

  const tehranNow = new Date(Date.now() + 210 * 60_000);
  const tehranDay = tehranNow.toISOString().slice(0, 10);
  const ip = req.headers.get('CF-Connecting-IP') ?? req.headers.get('X-Forwarded-For') ?? 'local';
  const visitorKey = (await sha256Hex(`${ip}|${ua.slice(0, 80)}|${tehranDay}`)).slice(0, 32);

  const isMobile = /Mobile|Android|iP(hone|od|ad)|IEMobile|BlackBerry|Kindle/i.test(ua);
  const deviceType = isMobile ? 'mobile' : 'desktop';
  const country = req.headers.get('CF-IPCountry') ?? null;
  const city = (req as unknown as { cf?: { city?: string } }).cf?.city ?? null;

  if (hasVisitorKeyCol !== false) {
    try {
      await db
        .prepare('INSERT OR IGNORE INTO site_visits (device_type, country, city, visitor_key) VALUES (?, ?, ?, ?)')
        .bind(deviceType, country, city, visitorKey)
        .run();
      hasVisitorKeyCol = true;
    } catch (err) {
      if (String(err).includes('visitor_key')) hasVisitorKeyCol = false;
      await db
        .prepare('INSERT INTO site_visits (device_type, country, city) VALUES (?, ?, ?)')
        .bind(deviceType, country, city)
        .run();
    }
  } else {
    await db
      .prepare('INSERT INTO site_visits (device_type, country, city) VALUES (?, ?, ?)')
      .bind(deviceType, country, city)
      .run();
  }

  const secondsUsedToday =
    tehranNow.getUTCHours() * 3600 + tehranNow.getUTCMinutes() * 60 + tehranNow.getUTCSeconds();
  const maxAge = Math.max(60, 86400 - secondsUsedToday);
  const secure = new URL(req.url).protocol === 'https:' ? '; Secure' : '';
  return `sg_v_unique=1; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure}`;
}

export async function recordOutboundClick(db: D1Database, targetType: string, url: string): Promise<void> {
  await db
    .prepare('INSERT INTO outbound_clicks (target_type, target_url) VALUES (?, ?)')
    .bind(targetType, url)
    .run();
}

export async function getAnalyticsStats(db: D1Database): Promise<AnalyticsStats> {
  const fallback: AnalyticsStats = {
    todayVisits: 0, monthVisits: 0, yearVisits: 0, totalVisits: 0,
    mobileVisits: 0, desktopVisits: 0, githubClicks: 0,
  };
  try {
    const [visRes, ghRes] = await db.batch([
      db.prepare(`
        SELECT
          COUNT(*) AS totalVisits,
          COALESCE(SUM(CASE WHEN visited_at >= datetime('now', '+210 minutes', 'start of day', '-210 minutes') THEN 1 ELSE 0 END), 0) AS todayVisits,
          COALESCE(SUM(CASE WHEN visited_at >= datetime('now', '+210 minutes', 'start of month', '-210 minutes') THEN 1 ELSE 0 END), 0) AS monthVisits,
          COALESCE(SUM(CASE WHEN visited_at >= datetime('now', '+210 minutes', 'start of year', '-210 minutes') THEN 1 ELSE 0 END), 0) AS yearVisits,
          COALESCE(SUM(CASE WHEN device_type = 'mobile' THEN 1 ELSE 0 END), 0) AS mobileVisits,
          COALESCE(SUM(CASE WHEN device_type = 'desktop' THEN 1 ELSE 0 END), 0) AS desktopVisits
        FROM site_visits
      `),
      db.prepare("SELECT COUNT(*) AS cnt FROM outbound_clicks WHERE target_type = 'github'"),
    ]);

    const visRow = (visRes?.results?.[0] ?? null) as unknown as Record<string, number> | null;
    const ghRow = (ghRes?.results?.[0] ?? null) as unknown as { cnt: number } | null;

    return {
      todayVisits: Number(visRow?.todayVisits ?? 0),
      monthVisits: Number(visRow?.monthVisits ?? 0),
      yearVisits: Number(visRow?.yearVisits ?? 0),
      totalVisits: Number(visRow?.totalVisits ?? 0),
      mobileVisits: Number(visRow?.mobileVisits ?? 0),
      desktopVisits: Number(visRow?.desktopVisits ?? 0),
      githubClicks: Number(ghRow?.cnt ?? 0),
    };
  } catch {
    return fallback;
  }
}

export async function recordAdminLogin(db: D1Database, adminId: number, req: Request): Promise<void> {
  const ip = req.headers.get('CF-Connecting-IP') ?? req.headers.get('X-Forwarded-For') ?? '127.0.0.1';
  const cf = (req as unknown as { cf?: { city?: string; country?: string } }).cf;
  const country = req.headers.get('CF-IPCountry') ?? cf?.country ?? 'IR';
  const city = cf?.city ?? '';
  const location = city ? `${city}, ${country}` : country;
  const ua = req.headers.get('User-Agent') ?? 'Unknown Browser';

  await db
    .prepare('INSERT INTO admin_logins (admin_id, ip, location, user_agent) VALUES (?, ?, ?, ?)')
    .bind(adminId, ip, location, ua)
    .run();
}

export async function getLastAdminLogins(db: D1Database, adminId: number, limit = 5): Promise<AdminLoginRecord[]> {
  const { results } = await db
    .prepare('SELECT id, ip, location, user_agent, logged_in_at FROM admin_logins WHERE admin_id = ? ORDER BY id DESC LIMIT ?')
    .bind(adminId, limit)
    .all<AdminLoginRecord>();
  return results ?? [];
}