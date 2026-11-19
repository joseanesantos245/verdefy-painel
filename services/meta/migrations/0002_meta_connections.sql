CREATE TABLE IF NOT EXISTS meta_connection (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  access_token_ciphertext TEXT NOT NULL,
  expires_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS meta_ad_accounts (
  account_id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT '',
  timezone_name TEXT NOT NULL DEFAULT '',
  account_status INTEGER,
  selected INTEGER NOT NULL DEFAULT 0 CHECK (selected IN (0, 1)),
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS meta_one_selected_account_idx
  ON meta_ad_accounts(selected) WHERE selected = 1;
