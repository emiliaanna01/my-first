-- Choices a customer can ask for with an item: [{"name": "Extra cheese", "price": 30}]
ALTER TABLE menu ADD COLUMN options JSONB NOT NULL DEFAULT '[]';
-- What the shop offers on one day. No row means the owner has not decided yet.
CREATE TABLE days (day TEXT PRIMARY KEY, data JSONB NOT NULL);
ALTER TABLE messages ADD COLUMN by_bot BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE conversations ADD COLUMN last_reply TEXT NOT NULL DEFAULT '', ADD COLUMN last_reply_at DOUBLE PRECISION NOT NULL DEFAULT 0;
-- A reply waiting for the owner to send it.
CREATE TABLE replies (
  psid TEXT PRIMARY KEY REFERENCES conversations ON DELETE CASCADE,
  body TEXT NOT NULL, at DOUBLE PRECISION NOT NULL, error TEXT NOT NULL DEFAULT '');
