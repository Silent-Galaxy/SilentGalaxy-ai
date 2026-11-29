ALTER TABLE admins ADD COLUMN site_name TEXT NOT NULL DEFAULT 'SilentGalaxy';

CREATE TABLE IF NOT EXISTS sections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  subtitle TEXT NULL,
  icon TEXT NOT NULL DEFAULT '🚀',
  kind TEXT NOT NULL DEFAULT 'projects' CHECK (kind IN ('projects', 'resources')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_visible INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT OR IGNORE INTO sections (id, slug, title, subtitle, icon, kind, sort_order) VALUES
  (1, 'projects', 'پروژه‌ها و نقشه راه پیشرفت', 'پیگیری شفاف مراحل توسعه و وضعیت پروژه‌ها', '🚀', 'projects', 1),
  (2, 'resources', 'ابزارها، ربات‌ها و منابع پیشنهادی', 'سایت‌ها، هوش مصنوعی‌ها و ربات‌های منتخب', '⚡', 'resources', 2);

ALTER TABLE projects ADD COLUMN section_id INTEGER NULL REFERENCES sections(id) ON DELETE SET NULL;
ALTER TABLE curated_resources ADD COLUMN section_id INTEGER NULL REFERENCES sections(id) ON DELETE SET NULL;
UPDATE projects SET section_id = 1 WHERE section_id IS NULL;
UPDATE curated_resources SET section_id = 2 WHERE section_id IS NULL;

ALTER TABLE site_visits ADD COLUMN visitor_key TEXT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_visits_unique_day ON site_visits(visitor_key) WHERE visitor_key IS NOT NULL;