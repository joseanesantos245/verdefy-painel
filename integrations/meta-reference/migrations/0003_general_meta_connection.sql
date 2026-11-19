CREATE TABLE IF NOT EXISTS meta_general_connection (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  access_token_ciphertext TEXT NOT NULL,
  expires_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
