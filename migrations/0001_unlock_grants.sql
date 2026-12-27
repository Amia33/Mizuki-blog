CREATE TABLE IF NOT EXISTS unlock_grants (
  user_id TEXT NOT NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('post', 'gallery')),
  slug TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, target_type, slug)
);

CREATE INDEX IF NOT EXISTS idx_unlock_grants_expires_at
  ON unlock_grants (expires_at);
