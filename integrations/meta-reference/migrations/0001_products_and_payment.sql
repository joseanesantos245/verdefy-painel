PRAGMA foreign_keys=OFF;
CREATE TABLE conversion_events_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_hash TEXT UNIQUE,
  event_day TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('visit','lead','checkout_started','payment_pending','payment_paid','payment_refused','payment_refunded','chargeback')),
  status TEXT NOT NULL DEFAULT '',
  product_id TEXT NOT NULL DEFAULT '',
  product_name TEXT NOT NULL DEFAULT '',
  payment_method TEXT NOT NULL DEFAULT '',
  customer_name TEXT NOT NULL DEFAULT '',
  customer_cpf TEXT NOT NULL DEFAULT '',
  customer_email TEXT NOT NULL DEFAULT '',
  customer_phone TEXT NOT NULL DEFAULT '',
  amount_cents INTEGER NOT NULL DEFAULT 0,
  net_amount_cents INTEGER NOT NULL DEFAULT 0,
  transaction_id TEXT NOT NULL DEFAULT '',
  utm_source TEXT NOT NULL DEFAULT '',
  utm_medium TEXT NOT NULL DEFAULT '',
  utm_campaign TEXT NOT NULL DEFAULT '',
  utm_content TEXT NOT NULL DEFAULT '',
  utm_term TEXT NOT NULL DEFAULT '',
  src TEXT NOT NULL DEFAULT '',
  received_at TEXT NOT NULL
);
INSERT INTO conversion_events_new (
 id,event_hash,event_day,event_type,status,customer_name,customer_cpf,customer_email,customer_phone,
 amount_cents,transaction_id,utm_source,utm_medium,utm_campaign,utm_content,utm_term,src,received_at
)
SELECT id,event_hash,event_day,event_type,status,customer_name,customer_cpf,customer_email,customer_phone,
 amount_cents,transaction_id,utm_source,utm_medium,utm_campaign,utm_content,utm_term,src,received_at
FROM conversion_events;
DROP TABLE conversion_events;
ALTER TABLE conversion_events_new RENAME TO conversion_events;
CREATE INDEX conversion_events_day_idx ON conversion_events(event_day);
CREATE INDEX conversion_events_type_idx ON conversion_events(event_type);
CREATE INDEX conversion_events_cpf_idx ON conversion_events(customer_cpf);
CREATE INDEX conversion_events_campaign_idx ON conversion_events(utm_source,utm_medium,utm_campaign);
CREATE INDEX conversion_events_received_idx ON conversion_events(received_at DESC);
CREATE INDEX conversion_events_product_idx ON conversion_events(product_id,product_name);

