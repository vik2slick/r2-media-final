-- Failed sign-ins to /admin/leads, for the lockout (10 failures in 15 minutes per visitor).
CREATE TABLE IF NOT EXISTS login_failures (
  ip_hash    TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_login_failures ON login_failures (ip_hash, created_at);
