-- Ask2Mail VIP, Admin, Packages, Dynamic Domains migration
-- Free domains are seeded; new domains are VIP-only by default.

CREATE TABLE IF NOT EXISTS admins (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS packages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  price_cents INTEGER NOT NULL DEFAULT 0,
  vip_domain_limit INTEGER NOT NULL DEFAULT 3,
  custom_domain_limit INTEGER NOT NULL DEFAULT 10,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'active', -- active | disabled
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS vip_users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active', -- active | suspended
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  package_id TEXT NOT NULL,
  start_at INTEGER NOT NULL,
  expiry_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active', -- active | expired | cancelled
  created_at INTEGER NOT NULL,
  FOREIGN KEY(user_id) REFERENCES vip_users(id) ON DELETE CASCADE,
  FOREIGN KEY(package_id) REFERENCES packages(id)
);

CREATE TABLE IF NOT EXISTS domains (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  is_free INTEGER NOT NULL DEFAULT 0, -- 1 only for the original four
  status TEXT NOT NULL DEFAULT 'pending', -- pending | verified | active | inactive
  dns_verified INTEGER NOT NULL DEFAULT 0,
  email_ready INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS package_domains (
  package_id TEXT NOT NULL,
  domain_id TEXT NOT NULL,
  PRIMARY KEY (package_id, domain_id),
  FOREIGN KEY(package_id) REFERENCES packages(id) ON DELETE CASCADE,
  FOREIGN KEY(domain_id) REFERENCES domains(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS user_domains (
  user_id TEXT NOT NULL,
  domain_id TEXT NOT NULL,
  PRIMARY KEY (user_id, domain_id),
  FOREIGN KEY(user_id) REFERENCES vip_users(id) ON DELETE CASCADE,
  FOREIGN KEY(domain_id) REFERENCES domains(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS custom_domains (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  domain_name TEXT NOT NULL,
  verification_token TEXT,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | verified | active | inactive
  dns_verified INTEGER NOT NULL DEFAULT 0,
  email_ready INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  FOREIGN KEY(user_id) REFERENCES vip_users(id) ON DELETE CASCADE,
  UNIQUE(user_id, domain_name)
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL, -- admin or vip user id
  subject_type TEXT NOT NULL, -- 'admin' | 'vip'
  token_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  admin_id TEXT,
  action TEXT NOT NULL,
  details TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON subscriptions(user_id, expiry_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_domains_name ON domains(name);

-- Seed the four original free domains
INSERT OR IGNORE INTO domains (id, name, is_free, status, dns_verified, email_ready, created_at) VALUES
  ('dom-ask2mail', 'ask2mail.com', 1, 'active', 1, 1, 1735689600000),
  ('dom-snowimail', 'snowimail.com', 1, 'active', 1, 1, 1735689600000),
  ('dom-eatdrink', 'eatdrink.rest', 1, 'active', 1, 1, 1735689600000),
  ('dom-brandly', 'brandly.sbs', 1, 'active', 1, 1, 1735689600000);

-- Seed default packages (editable later)
INSERT OR IGNORE INTO packages (id, name, price_cents, vip_domain_limit, custom_domain_limit, description, status, created_at) VALUES
  ('pkg-9', '$9/month', 900, 3, 10, 'Access to at least 3 VIP domains. Up to 10 custom domains. Premium inbox functionality. VIP dashboard.', 'active', 1735689600000),
  ('pkg-17', '$17/month', 1700, 10, 10, 'Access to 10 VIP domains. Up to 10 custom domains. Premium inbox functionality. VIP dashboard. Priority support.', 'active', 1735689600000);
