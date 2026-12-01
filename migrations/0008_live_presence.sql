CREATE TABLE IF NOT EXISTS live_presence (
  visitor_hash TEXT PRIMARY KEY,
  last_seen INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_live_presence_seen ON live_presence(last_seen);