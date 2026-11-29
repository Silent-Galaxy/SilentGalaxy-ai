import type { SectionItem, SectionKind } from '../../system/types';

export const DEFAULT_SECTIONS: SectionItem[] = [
  {
    id: 1,
    slug: 'projects',
    title: 'پروژه‌ها و نقشه راه پیشرفت',
    subtitle: 'پیگیری شفاف مراحل توسعه و وضعیت پروژه‌ها',
    icon: '🚀',
    kind: 'projects',
    sort_order: 1,
    is_visible: 1,
  },
  {
    id: 2,
    slug: 'resources',
    title: 'ابزارها، ربات‌ها و منابع پیشنهادی',
    subtitle: 'سایت‌ها، هوش مصنوعی‌ها و ربات‌های منتخب',
    icon: '⚡',
    kind: 'resources',
    sort_order: 2,
    is_visible: 1,
  },
];

export async function getAllSections(db: D1Database): Promise<SectionItem[]> {
  try {
    const { results } = await db
      .prepare('SELECT id, slug, title, subtitle, icon, kind, sort_order, is_visible FROM sections ORDER BY sort_order ASC, id ASC')
      .all<SectionItem>();
    return results && results.length ? results : DEFAULT_SECTIONS;
  } catch {
    return DEFAULT_SECTIONS;
  }
}

export async function saveSection(
  db: D1Database,
  data: { id: number; title: string; subtitle: string; icon: string; kind: SectionKind; sort_order: number; is_visible: number },
): Promise<SectionItem> {
  const kind: SectionKind = data.kind === 'resources' ? 'resources' : 'projects';
  const icon = data.icon || (kind === 'projects' ? '🚀' : '⚡');
  if (data.id > 0) {
    await db
      .prepare('UPDATE sections SET title = ?, subtitle = ?, icon = ?, kind = ?, sort_order = ?, is_visible = ? WHERE id = ?')
      .bind(data.title, data.subtitle || null, icon, kind, data.sort_order, data.is_visible ? 1 : 0, data.id)
      .run();
    const updated = await db
      .prepare('SELECT id, slug, title, subtitle, icon, kind, sort_order, is_visible FROM sections WHERE id = ?')
      .bind(data.id)
      .first<SectionItem>();
    if (updated) return updated;
  }

  const slug = `sec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const res = await db
    .prepare('INSERT INTO sections (slug, title, subtitle, icon, kind, sort_order, is_visible) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(slug, data.title, data.subtitle || null, icon, kind, data.sort_order, data.is_visible ? 1 : 0)
    .run();
  return {
    id: Number(res.meta.last_row_id),
    slug,
    title: data.title,
    subtitle: data.subtitle || null,
    icon,
    kind,
    sort_order: data.sort_order,
    is_visible: data.is_visible ? 1 : 0,
  };
}

export async function deleteSection(db: D1Database, id: number): Promise<void> {
  if (id <= 2) throw new Error('بخش‌های پایه قابل حذف نیستند؛ می‌توانید آن‌ها را ویرایش یا مخفی کنید.');
  await db.batch([
    db.prepare('UPDATE projects SET section_id = 1 WHERE section_id = ?').bind(id),
    db.prepare('UPDATE curated_resources SET section_id = 2 WHERE section_id = ?').bind(id),
    db.prepare('DELETE FROM sections WHERE id = ?').bind(id),
  ]);
}