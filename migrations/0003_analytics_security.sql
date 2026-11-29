CREATE TABLE IF NOT EXISTS site_visits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  visited_at TEXT NOT NULL DEFAULT (datetime('now')),
  device_type TEXT NOT NULL DEFAULT 'desktop',
  country TEXT NULL,
  city TEXT NULL
);
CREATE INDEX IF NOT EXISTS idx_visits_date ON site_visits(visited_at);

CREATE TABLE IF NOT EXISTS outbound_clicks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  target_type TEXT NOT NULL DEFAULT 'github',
  target_url TEXT NOT NULL,
  clicked_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_clicks_date ON outbound_clicks(clicked_at);

CREATE TABLE IF NOT EXISTS admin_logins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_id INTEGER NOT NULL,
  ip TEXT NOT NULL,
  location TEXT NULL,
  user_agent TEXT NULL,
  logged_in_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_admin_logins ON admin_logins(admin_id, logged_in_at DESC);