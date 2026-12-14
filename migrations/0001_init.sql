CREATE TABLE IF NOT EXISTS inboxes (
  id TEXT PRIMARY KEY,
  address TEXT UNIQUE NOT NULL,
  domain TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  password_salt TEXT,
  password_hash TEXT
);
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  inbox_id TEXT NOT NULL,
  sender TEXT,
  subject TEXT,
  body TEXT,
  received_at INTEGER NOT NULL,
  FOREIGN KEY(inbox_id) REFERENCES inboxes(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_messages_inbox ON messages(inbox_id, received_at DESC);
