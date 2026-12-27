CREATE TABLE settings (key TEXT PRIMARY KEY, data JSONB NOT NULL);
-- Random values made once, inside the database, so nobody has to invent or paste them.
INSERT INTO settings VALUES ('secrets', jsonb_build_object(
  'session', gen_random_uuid()::text || gen_random_uuid()::text,
  'verify', gen_random_uuid()::text,
  'sheet', gen_random_uuid()::text || gen_random_uuid()::text));

CREATE TABLE menu (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, price DOUBLE PRECISION NOT NULL,
  cat TEXT NOT NULL DEFAULT '', available BOOLEAN NOT NULL DEFAULT TRUE, pos DOUBLE PRECISION NOT NULL);

CREATE TABLE conversations (
  psid TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '',
  last_ts DOUBLE PRECISION NOT NULL DEFAULT 0,     -- newest message from anyone
  last_in DOUBLE PRECISION NOT NULL DEFAULT 0,     -- newest message from the customer
  read_ts DOUBLE PRECISION NOT NULL DEFAULT 0,     -- the AI has read up to here
  handled_ts DOUBLE PRECISION NOT NULL DEFAULT 0,  -- the owner has dealt with everything up to here
  tries INTEGER NOT NULL DEFAULT 0, tried_at DOUBLE PRECISION NOT NULL DEFAULT 0);
CREATE INDEX conversations_last ON conversations (last_ts DESC);

CREATE TABLE messages (
  mid TEXT PRIMARY KEY, psid TEXT NOT NULL REFERENCES conversations ON DELETE CASCADE,
  ts DOUBLE PRECISION NOT NULL, from_shop BOOLEAN NOT NULL, body TEXT NOT NULL);
CREATE INDEX messages_chat ON messages (psid, ts);

CREATE TABLE orders (
  id TEXT PRIMARY KEY, day TEXT NOT NULL, no INTEGER NOT NULL, status TEXT NOT NULL, paid BOOLEAN NOT NULL,
  data JSONB NOT NULL, psid TEXT, at DOUBLE PRECISION NOT NULL, updated_at DOUBLE PRECISION NOT NULL,
  sheet_due BOOLEAN NOT NULL DEFAULT TRUE, UNIQUE (day, no));
CREATE INDEX orders_unfinished ON orders (day) WHERE status NOT IN ('done', 'cancelled') OR NOT paid;
CREATE INDEX orders_sheet ON orders (updated_at) WHERE sheet_due;

-- What the AI found in a chat, waiting for the owner to check.
CREATE TABLE found (
  id TEXT PRIMARY KEY, psid TEXT NOT NULL REFERENCES conversations ON DELETE CASCADE,
  kind TEXT NOT NULL, data JSONB NOT NULL, ver INTEGER NOT NULL DEFAULT 1, upto DOUBLE PRECISION NOT NULL,
  state TEXT NOT NULL DEFAULT 'check', order_id TEXT, created_at DOUBLE PRECISION NOT NULL);
CREATE UNIQUE INDEX found_one_open ON found (psid) WHERE state = 'check';
