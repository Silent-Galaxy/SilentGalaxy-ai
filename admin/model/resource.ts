import { sanitizeHttpUrl } from '../../system/library/html';
import type { CuratedResource } from '../../system/types';

const RESOURCE_SELECT =
  "id, COALESCE(section_id, 2) AS section_id, title, url, description, category, icon, sort_order, COALESCE(is_featured, 0) AS is_featured, COALESCE(reactions, '{}') AS reactions, created_at";
const RESOURCE_LEGACY_SELECT =
  "id, 2 AS section_id, title, url, description, category, icon, sort_order, 0 AS is_featured, '{}' AS reactions, created_at";

export async function ensureResourceExtras(db: D1Database): Promise<void> {
  const alters = [
    'ALTER TABLE curated_resources ADD COLUMN section_id INTEGER NULL REFERENCES sections(id) ON DELETE SET NULL',
    'ALTER TABLE curated_resources ADD COLUMN is_featured INTEGER NOT NULL DEFAULT 0',
    "ALTER TABLE curated_resources ADD COLUMN reactions TEXT NULL DEFAULT '{}'",
  ];
  for (const sql of alters) {
    try { await db.prepare(sql).run(); } catch {}
  }
}

export async function getAllResources(db: D1Database): Promise<CuratedResource[]> {
  try {
    const { results } = await db
      .prepare(`SELECT ${RESOURCE_SELECT} FROM curated_resources ORDER BY sort_order ASC, id DESC`)
      .all<CuratedResource>();
    return results ?? [];
  } catch {
    await ensureResourceExtras(db);
    try {
      const { results } = await db
        .prepare(`SELECT ${RESOURCE_SELECT} FROM curated_resources ORDER BY sort_order ASC, id DESC`)
        .all<CuratedResource>();
      return results ?? [];
    } catch {
      try {
        const { results } = await db
          .prepare(`SELECT ${RESOURCE_LEGACY_SELECT} FROM curated_resources ORDER BY sort_order ASC, id DESC`)
          .all<CuratedResource>();
        return results ?? [];
      } catch {
        return [];
      }
    }
  }
}

async function getResourceById(db: D1Database, id: number, withExtras = true): Promise<CuratedResource | null> {
  const sql = withExtras
    ? `SELECT ${RESOURCE_SELECT} FROM curated_resources WHERE id = ?`
    : `SELECT ${RESOURCE_LEGACY_SELECT} FROM curated_resources WHERE id = ?`;
  return (await db.prepare(sql).bind(id).first<CuratedResource>()) ?? null;
}

async function resolveFallbackSectionId(db: D1Database): Promise<number | null> {
  try {
    const row = await db
      .prepare("SELECT id FROM sections ORDER BY CASE WHEN kind = 'resources' THEN 0 ELSE 1 END, sort_order ASC, id ASC LIMIT 1")
      .first<{ id: number }>();
    return row?.id ?? null;
  } catch {
    return null;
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
    is_featured?: number;
  },
): Promise<CuratedResource> {
  const safeUrl = sanitizeHttpUrl(data.url);
  if (!safeUrl) throw new Error('لینک وارد شده معتبر نیست (باید http یا https باشد).');
  const title = data.title.trim();
  if (!title) throw new Error('عنوان ابزار یا منبع الزامی است.');
  const category = data.category.trim() || 'هوش مصنوعی و ابزارها';
  const icon = data.icon.trim() || '⚡';
  const desc = data.description.trim() || null;
  const sortOrder = Number.isFinite(data.sort_order) ? Math.trunc(data.sort_order) : 0;
  const secId = data.section_id && data.section_id > 0 ? Math.trunc(data.section_id) : 2;
  const featured = data.is_featured ? 1 : 0;

  const persist = async (targetSecId: number | null, withExtras: boolean): Promise<CuratedResource> => {
    if (data.id > 0) {
      const res = withExtras
        ? await db
            .prepare('UPDATE curated_resources SET section_id = ?, title = ?, url = ?, description = ?, category = ?, icon = ?, sort_order = ?, is_featured = ? WHERE id = ?')
            .bind(targetSecId, title, safeUrl, desc, category, icon, sortOrder, featured, data.id)
            .run()
        : await db
            .prepare('UPDATE curated_resources SET title = ?, url = ?, description = ?, category = ?, icon = ?, sort_order = ? WHERE id = ?')
            .bind(title, safeUrl, desc, category, icon, sortOrder, data.id)
            .run();
      if (!res.meta.changes) {
        const exists = await getResourceById(db, data.id, withExtras);
        if (!exists) throw new Error('منبع مورد نظر یافت نشد.');
      }
      return (await getResourceById(db, data.id, withExtras)) ?? {
        id: data.id, section_id: targetSecId ?? 2, title, url: safeUrl, description: desc, category, icon, sort_order: sortOrder, is_featured: featured, reactions: '{}', created_at: new Date().toISOString(),
      };
    }

    const res = withExtras
      ? await db
          .prepare('INSERT INTO curated_resources (section_id, title, url, description, category, icon, sort_order, is_featured) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
          .bind(targetSecId, title, safeUrl, desc, category, icon, sortOrder, featured)
          .run()
      : await db
          .prepare('INSERT INTO curated_resources (title, url, description, category, icon, sort_order) VALUES (?, ?, ?, ?, ?, ?)')
          .bind(title, safeUrl, desc, category, icon, sortOrder)
          .run();
    const newId = Number(res.meta.last_row_id);
    return (await getResourceById(db, newId, withExtras)) ?? {
      id: newId, section_id: targetSecId ?? 2, title, url: safeUrl, description: desc, category, icon, sort_order: sortOrder, is_featured: featured, reactions: '{}', created_at: new Date().toISOString(),
    };
  };

  try {
    return await persist(secId, true);
  } catch (err) {
    if (err instanceof Error && err.message === 'منبع مورد نظر یافت نشد.') throw err;
    await ensureResourceExtras(db);
    try {
      return await persist(secId, true);
    } catch (err2) {
      if (err2 instanceof Error && err2.message === 'منبع مورد نظر یافت نشد.') throw err2;
      try {
        const fallbackSec = await resolveFallbackSectionId(db);
        return await persist(fallbackSec, true);
      } catch (err3) {
        if (err3 instanceof Error && err3.message === 'منبع مورد نظر یافت نشد.') throw err3;
        return await persist(null, false);
      }
    }
  }
}

export async function reactToResource(db: D1Database, id: number, reactType: string): Promise<Record<string, number> | null> {
  const runUpdate = async (): Promise<Record<string, number> | null> => {
    const row = await db.prepare('SELECT reactions FROM curated_resources WHERE id = ?').bind(id).first<{ reactions: string | null }>();
    if (!row) return null;
    let reacts: Record<string, number> = {};
    try { reacts = JSON.parse(row.reactions || '{}'); } catch {}
    reacts[reactType] = (reacts[reactType] || 0) + 1;
    await db.prepare('UPDATE curated_resources SET reactions = ? WHERE id = ?').bind(JSON.stringify(reacts), id).run();
    return reacts;
  };
  try {
    return await runUpdate();
  } catch {
    await ensureResourceExtras(db);
    return await runUpdate();
  }
}

export async function deleteResource(db: D1Database, id: number): Promise<void> {
  if (id <= 0) return;
  await db.prepare('DELETE FROM curated_resources WHERE id = ?').bind(id).run();
}