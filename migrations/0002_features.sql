-- Add GitHub stats, fork status, and featured flag to projects
ALTER TABLE projects ADD COLUMN stars_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE projects ADD COLUMN forks_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE projects ADD COLUMN is_fork INTEGER NOT NULL DEFAULT 0;
ALTER TABLE projects ADD COLUMN is_featured INTEGER NOT NULL DEFAULT 0;

-- Add social and donation links to admins profile
ALTER TABLE admins ADD COLUMN social_links TEXT NULL;
ALTER TABLE admins ADD COLUMN donation_links TEXT NULL;

-- Curated Resources / AI Tools / Bots / Links
CREATE TABLE IF NOT EXISTS curated_resources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  description TEXT NULL,
  category TEXT NOT NULL DEFAULT 'هوش مصنوعی و ابزارها',
  icon TEXT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_resources_category ON curated_resources(category, sort_order ASC);