-- Add custom emoji and reactions to projects
ALTER TABLE projects ADD COLUMN emoji TEXT NULL;
ALTER TABLE projects ADD COLUMN reactions TEXT NULL DEFAULT '{}';

-- Add site icon brand setting to admins profile
ALTER TABLE admins ADD COLUMN site_icon TEXT NOT NULL DEFAULT '🌌';