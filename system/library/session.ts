import { parseCookies } from './html';
import { randomHex, sha256Hex, timingSafeEqualStr } from './crypto';
import type { SessionData } from '../types';

const SID_COOKIE = 'sg_sid';
const CSRF_COOKIE = 'sg_csrf';
const TTL_SEC = 7 * 24 * 3600;

export const isHttpsRequest = (req: Request): boolean =>
  new URL(req.url).protocol === 'https:' || req.headers.get('X-Forwarded-Proto') === 'https';

const cookieFlags = (https: boolean, maxAge: number): string =>
  `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${https ? '; Secure' : ''}`;

export async function getSession(db: D1Database, req: Request): Promise<SessionData | null> {
  const sid = parseCookies(req.headers.get('Cookie'))[SID_COOKIE];
  if (!sid || !/^[a-f0-9]{64}$/.test(sid)) return null;
  const now = Math.floor(Date.now() / 1000);
  return db
    .prepare('SELECT id, admin_id, csrf_token, flash, expires_at FROM sessions WHERE id = ? AND expires_at > ?')
    .bind(sid, now)
    .first<SessionData>();
}

export async function createSession(db: D1Database, adminId: number, https: boolean): Promise<{ cookie: string; sid: string }> {
  const sid = randomHex(32);
  const csrf = randomHex(32);
  const now = Math.floor(Date.now() / 1000);
  await db.batch([
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now),
    db.prepare('INSERT INTO sessions (id, admin_id, csrf_token, expires_at, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(sid, adminId, csrf, now + TTL_SEC, now),
  ]);
  return { sid, cookie: `${SID_COOKIE}=${sid}; ${cookieFlags(https, TTL_SEC)}` };
}

export async function destroySession(db: D1Database, sid: string | undefined, https: boolean): Promise<string> {
  if (sid) await db.prepare('DELETE FROM sessions WHERE id = ?').bind(sid).run();
  return `${SID_COOKIE}=; ${cookieFlags(https, 0)}`;
}

export async function popFlash(db: D1Database, session: SessionData): Promise<string> {
  if (!session.flash) return '';
  await db.prepare('UPDATE sessions SET flash = NULL WHERE id = ?').bind(session.id).run();
  return session.flash;
}

export const setFlash = (db: D1Database, sid: string, msg: string): Promise<D1Result> =>
  db.prepare('UPDATE sessions SET flash = ? WHERE id = ?').bind(msg, sid).run();

export function issuePreAuthCsrf(https: boolean, req?: Request): { token: string; cookie: string } {
  const existing = req ? parseCookies(req.headers.get('Cookie'))[CSRF_COOKIE] : undefined;
  const token = existing && /^[a-f0-9]{64}$/.test(existing) ? existing : randomHex(32);
  return { token, cookie: `${CSRF_COOKIE}=${token}; ${cookieFlags(https, 43200)}` };
}

export function verifyPreAuthCsrf(req: Request, formToken: unknown): boolean {
  const cookieVal = parseCookies(req.headers.get('Cookie'))[CSRF_COOKIE];
  if (!cookieVal || typeof formToken !== 'string' || !formToken) return false;
  return timingSafeEqualStr(cookieVal, formToken);
}

export const verifySessionCsrf = (session: SessionData, token: unknown): boolean =>
  typeof token === 'string' && token.length > 0 && timingSafeEqualStr(session.csrf_token, token);

export async function getClientIpHash(req: Request): Promise<string> {
  const ip = req.headers.get('CF-Connecting-IP') ?? req.headers.get('X-Forwarded-For') ?? 'local';
  return sha256Hex(ip);
}

export async function getLoginLockRemaining(db: D1Database, ipHash: string): Promise<number> {
  const row = await db.prepare('SELECT locked_until FROM login_attempts WHERE ip_hash = ?').bind(ipHash).first<{ locked_until: number }>();
  const now = Math.floor(Date.now() / 1000);
  return row && row.locked_until > now ? row.locked_until - now : 0;
}

export async function recordLoginFailure(db: D1Database, ipHash: string): Promise<void> {
  const row = await db.prepare('SELECT attempts FROM login_attempts WHERE ip_hash = ?').bind(ipHash).first<{ attempts: number }>();
  const next = (row?.attempts ?? 0) + 1;
  const lockedUntil = next >= 5 ? Math.floor(Date.now() / 1000) + 60 : 0;
  const storedAttempts = next >= 5 ? 0 : next;
  await db
    .prepare('INSERT INTO login_attempts (ip_hash, attempts, locked_until) VALUES (?, ?, ?) ON CONFLICT(ip_hash) DO UPDATE SET attempts = excluded.attempts, locked_until = excluded.locked_until')
    .bind(ipHash, storedAttempts, lockedUntil)
    .run();
}

export const clearLoginFailures = (db: D1Database, ipHash: string): Promise<D1Result> =>
  db.prepare('DELETE FROM login_attempts WHERE ip_hash = ?').bind(ipHash).run();