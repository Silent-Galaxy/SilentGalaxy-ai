import { hashPassword } from '../../system/library/crypto';

export async function countAdmins(db: D1Database): Promise<number> {
  const row = await db.prepare('SELECT COUNT(*) AS cnt FROM admins').first<{ cnt: number }>();
  return Number(row?.cnt ?? 0);
}

export async function findAdminByUsername(db: D1Database, username: string): Promise<{ id: number; password_hash: string } | null> {
  return db.prepare('SELECT id, password_hash FROM admins WHERE username = ? LIMIT 1')
    .bind(username)
    .first<{ id: number; password_hash: string }>();
}

export async function createAdmin(db: D1Database, username: string, password: string, fullName: string, jobTitle: string): Promise<void> {
  const hash = await hashPassword(password);
  await db
    .prepare('INSERT INTO admins (username, password_hash, full_name, job_title) VALUES (?, ?, ?, ?)')
    .bind(username, hash, fullName || 'مدیر سایت', jobTitle || 'مهندس نرم‌افزار')
    .run();
}