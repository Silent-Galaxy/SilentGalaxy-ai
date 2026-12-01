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

const TEHRAN_OFFSET_MS = 210 * 60_000;
const DAY_MS = 86_400_000;
const ONLINE_WINDOW_MS = 90_000;

const toSqliteUtc = (ms: number): string => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');

function getTehranJalaliBounds(nowMs = Date.now()): { todayStart: string; monthStart: string; yearStart: string } {
  const todayStartMs = Math.floor((nowMs + TEHRAN_OFFSET_MS) / DAY_MS) * DAY_MS - TEHRAN_OFFSET_MS;
  let jMonth = 1, jDay = 1;
  try {
    const parts = new Intl.DateTimeFormat('en-US-u-ca-persian', {
      timeZone: 'Asia/Tehran', month: 'numeric', day: 'numeric',
    }).formatToParts(nowMs);
    jMonth = Math.max(1, Math.min(12, Number(parts.find((p) => p.type === 'month')?.value || 1)));
    jDay = Math.max(1, Math.min(31, Number(parts.find((p) => p.type === 'day')?.value || 1)));
  } catch {}
  const daysBeforeMonth = jMonth <= 7 ? (jMonth - 1) * 31 : 186 + (jMonth - 7) * 30;
  return {
    todayStart: toSqliteUtc(todayStartMs),
    monthStart: toSqliteUtc(todayStartMs - (jDay - 1) * DAY_MS),
    yearStart: toSqliteUtc(todayStartMs - (daysBeforeMonth + jDay - 1) * DAY_MS),
  };
}

async function touchPresenceAndCount(db: D1Database, req?: Request): Promise<number> {
  const nowMs = Date.now();
  const activeSince = nowMs - ONLINE_WINDOW_MS;
  const pruneBefore = nowMs - 300_000;
  let visitorHash: string | null = null;
  if (req) {
    const ua = req.headers.get('User-Agent') ?? '';
    if (ua && !BOT_RE.test(ua)) {
      const ip = req.headers.get('CF-Connecting-IP') ?? req.headers.get('X-Forwarded-For') ?? 'local';
      visitorHash = (await sha256Hex(`${ip}|${ua.slice(0, 80)}`)).slice(0, 24);
    }
  }
  const run = async () => {
    const stmts = visitorHash
      ? [
          db.prepare('INSERT INTO live_presence (visitor_hash, last_seen) VALUES (?, ?) ON CONFLICT(visitor_hash) DO UPDATE SET last_seen = excluded.last_seen').bind(visitorHash, nowMs),
          db.prepare('DELETE FROM live_presence WHERE last_seen < ?').bind(pruneBefore),
          db.prepare('SELECT COUNT(*) AS cnt FROM live_presence WHERE last_seen >= ?').bind(activeSince),
        ]
      : [db.prepare('SELECT COUNT(*) AS cnt FROM live_presence WHERE last_seen >= ?').bind(activeSince)];
    const res = await db.batch(stmts);
    const cntRow = (res[res.length - 1]?.results?.[0] ?? null) as { cnt?: number } | null;
    return Math.max(visitorHash ? 1 : 0, Number(cntRow?.cnt ?? 0));
  };
  try {
    return await run();
  } catch {
    try {
      await db.batch([
        db.prepare('CREATE TABLE IF NOT EXISTS live_presence (visitor_hash TEXT PRIMARY KEY, last_seen INTEGER NOT NULL)'),
        db.prepare('CREATE INDEX IF NOT EXISTS idx_live_presence_seen ON live_presence(last_seen)'),
      ]);
      return await run();
    } catch { return visitorHash ? 1 : 0; }
  }
}

export async function getAnalyticsStats(db: D1Database, req?: Request): Promise<AnalyticsStats> {
  const fallback: AnalyticsStats = {
    todayVisits: 0, monthVisits: 0, yearVisits: 0, totalVisits: 0,
    mobileVisits: 0, desktopVisits: 0, githubClicks: 0, onlineCount: 1,
  };
  try {
    const { todayStart, monthStart, yearStart } = getTehranJalaliBounds();
    const [batchRes, onlineCount] = await Promise.all([
      db.batch([
        db.prepare(`
          SELECT
            COUNT(*) AS totalVisits,
            COALESCE(SUM(CASE WHEN visited_at >= ? THEN 1 ELSE 0 END), 0) AS todayVisits,
            COALESCE(SUM(CASE WHEN visited_at >= ? THEN 1 ELSE 0 END), 0) AS monthVisits,
            COALESCE(SUM(CASE WHEN visited_at >= ? THEN 1 ELSE 0 END), 0) AS yearVisits,
            COALESCE(SUM(CASE WHEN device_type = 'mobile' THEN 1 ELSE 0 END), 0) AS mobileVisits,
            COALESCE(SUM(CASE WHEN device_type = 'desktop' THEN 1 ELSE 0 END), 0) AS desktopVisits
          FROM site_visits
        `).bind(todayStart, monthStart, yearStart),
        db.prepare("SELECT COUNT(*) AS cnt FROM outbound_clicks WHERE target_type = 'github'"),
      ]),
      touchPresenceAndCount(db, req),
    ]);

    const visRow = (batchRes[0]?.results?.[0] ?? null) as unknown as Record<string, number> | null;
    const ghRow = (batchRes[1]?.results?.[0] ?? null) as unknown as { cnt: number } | null;
    return {
      todayVisits: Number(visRow?.todayVisits ?? 0),
      monthVisits: Number(visRow?.monthVisits ?? 0),
      yearVisits: Number(visRow?.yearVisits ?? 0),
      totalVisits: Number(visRow?.totalVisits ?? 0),
      mobileVisits: Number(visRow?.mobileVisits ?? 0),
      desktopVisits: Number(visRow?.desktopVisits ?? 0),
      githubClicks: Number(ghRow?.cnt ?? 0),
      onlineCount,
    };
  } catch { return fallback; }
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