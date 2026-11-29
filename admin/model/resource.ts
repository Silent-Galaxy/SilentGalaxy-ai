import { sanitizeHttpUrl } from '../../system/library/html';
import type { CuratedResource } from '../../system/types';

export async function getAllResources(db: D1Database): Promise<CuratedResource[]> {
  try {
    const { results } = await db
      .prepare('SELECT id, COALESCE(section_id, 2) AS section_id, title, url, description, category, icon, sort_order, created_at FROM curated_resources ORDER BY sort_order ASC, id DESC')
      .all<CuratedResource>();
    return results ?? [];
  } catch {
    try {
      const { results } = await db
        .prepare('SELECT id, 2 AS section_id, title, url, description, category, icon, sort_order, created_at FROM curated_resources ORDER BY sort_order ASC, id DESC')
        .all<CuratedResource>();
      return results ?? [];
    } catch {
      return [];
    }
  }
}

export async function saveResource(
  db: D1Database,
  data: {
    id: number;
    section_id?: number | null;
    title: string;
    url: string;
    description: string;
    category: string;
    icon: string;
    sort_order: number;
  },
): Promise<void> {
  const safeUrl = sanitizeHttpUrl(data.url);
  if (!safeUrl) throw new Error('لینک وارد شده معتبر نیست (باید http یا https باشد).');
  const secId = data.section_id && data.section_id > 0 ? data.section_id : 2;

  if (data.id > 0) {
    await db
      .prepare('UPDATE curated_resources SET section_id = ?, title = ?, url = ?, description = ?, category = ?, icon = ?, sort_order = ? WHERE id = ?')
      .bind(secId, data.title, safeUrl, data.description || null, data.category, data.icon || null, data.sort_order, data.id)
      .run();
    return;
  }
  await db
    .prepare('INSERT INTO curated_resources (section_id, title, url, description, category, icon, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(secId, data.title, safeUrl, data.description || null, data.category, data.icon || null, data.sort_order)
    .run();
}

export async function deleteResource(db: D1Database, id: number): Promise<void> {
  if (id <= 0) return;
  await db.prepare('DELETE FROM curated_resources WHERE id = ?').bind(id).run();
}