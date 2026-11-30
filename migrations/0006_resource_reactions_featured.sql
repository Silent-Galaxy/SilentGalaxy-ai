ALTER TABLE curated_resources ADD COLUMN is_featured INTEGER NOT NULL DEFAULT 0;
ALTER TABLE curated_resources ADD COLUMN reactions TEXT NULL DEFAULT '{}';