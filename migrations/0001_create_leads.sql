-- Leads from the chat assistant and the quote form.
CREATE TABLE IF NOT EXISTS leads (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  source     TEXT NOT NULL,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL,
  phone      TEXT,
  event_type TEXT,
  event_date TEXT,
  location   TEXT,
  guests     TEXT,
  services   TEXT,
  package    TEXT,
  budget     TEXT,
  idea       TEXT,
  page       TEXT,
  ip_hash    TEXT
);

-- Rate limiting looks up recent leads per visitor
CREATE INDEX IF NOT EXISTS idx_leads_ip_time ON leads (ip_hash, created_at);
