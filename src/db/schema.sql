-- Sunnyvale Farm 3D — Neon PostgreSQL Schema
-- Safe to run multiple times (idempotent CREATE TABLE IF NOT EXISTS).
-- You can also let server.ts apply this automatically on startup when DATABASE_URL is set.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  email TEXT,
  display_name TEXT NOT NULL,
  farm_name TEXT NOT NULL,
  friend_code TEXT NOT NULL,
  password_hash TEXT NOT NULL DEFAULT '',
  recovery_hash TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'player',
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  banned BOOLEAN NOT NULL DEFAULT FALSE,
  ban_reason TEXT,
  ban_expires_at BIGINT,
  muted_until_ms BIGINT,
  pending_coins INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  daily_streak INTEGER NOT NULL DEFAULT 0,
  last_daily_claim_key TEXT,
  friends JSONB NOT NULL DEFAULT '[]'::jsonb,
  blocked JSONB NOT NULL DEFAULT '[]'::jsonb,
  farm_state JSONB,
  mailbox JSONB NOT NULL DEFAULT '[]'::jsonb,
  likes_count INTEGER NOT NULL DEFAULT 0,
  waters_count INTEGER NOT NULL DEFAULT 0,
  liked_by_day JSONB NOT NULL DEFAULT '{}'::jsonb,
  watered_by_day JSONB NOT NULL DEFAULT '{}'::jsonb,
  guestbook JSONB NOT NULL DEFAULT '[]'::jsonb,
  npc_stand JSONB,
  npc_stand_day_key TEXT,
  npc_stand_bucket INTEGER,
  is_npc BOOLEAN NOT NULL DEFAULT FALSE,
  phone_number TEXT,
  updated_at_ms BIGINT NOT NULL,
  created_at_ms BIGINT NOT NULL,
  last_seen_ms BIGINT
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE users SET is_admin = TRUE WHERE role = 'admin' AND is_admin = FALSE;
UPDATE users SET role = 'admin' WHERE is_admin = TRUE AND role <> 'admin';

CREATE INDEX IF NOT EXISTS idx_users_username_lower ON users (LOWER(username));
CREATE INDEX IF NOT EXISTS idx_users_friend_code ON users (UPPER(friend_code));
CREATE INDEX IF NOT EXISTS idx_users_level ON users (level DESC);
CREATE INDEX IF NOT EXISTS idx_users_phone ON users (phone_number);
CREATE INDEX IF NOT EXISTS idx_users_is_admin ON users (is_admin) WHERE is_admin = TRUE;

CREATE TABLE IF NOT EXISTS friend_requests (
  id TEXT PRIMARY KEY,
  from_user_id TEXT NOT NULL,
  to_user_id TEXT NOT NULL,
  created_at_ms BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_friend_requests_from ON friend_requests (from_user_id);
CREATE INDEX IF NOT EXISTS idx_friend_requests_to ON friend_requests (to_user_id);

CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY,
  room TEXT NOT NULL DEFAULT 'global',
  from_user_id TEXT NOT NULL,
  username TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'player',
  sticker TEXT,
  text TEXT NOT NULL,
  created_at_ms BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_room_time ON chat_messages (room, created_at_ms DESC);

CREATE TABLE IF NOT EXISTS direct_messages (
  id TEXT PRIMARY KEY,
  client_msg_id TEXT,
  conversation_id TEXT NOT NULL,
  sender_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  receiver_id TEXT NOT NULL,
  receiver_name TEXT NOT NULL,
  text TEXT NOT NULL,
  sticker_id TEXT,
  invite JSONB,
  created_at_ms BIGINT NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent',
  is_read BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_dm_conversation_time ON direct_messages (conversation_id, created_at_ms DESC);
CREATE INDEX IF NOT EXISTS idx_dm_receiver_read ON direct_messages (receiver_id, is_read);

CREATE TABLE IF NOT EXISTS market_listings (
  id TEXT PRIMARY KEY,
  seller_id TEXT NOT NULL,
  seller_name TEXT NOT NULL,
  seller_username TEXT NOT NULL,
  item_category TEXT NOT NULL DEFAULT 'product',
  item_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  qty INTEGER NOT NULL,
  price INTEGER NOT NULL,
  created_at_ms BIGINT NOT NULL,
  sold BOOLEAN NOT NULL DEFAULT FALSE,
  buyer_id TEXT,
  buyer_name TEXT,
  sold_at_ms BIGINT
);

CREATE INDEX IF NOT EXISTS idx_market_active_time ON market_listings (sold, created_at_ms DESC);
CREATE INDEX IF NOT EXISTS idx_market_seller ON market_listings (seller_id);

CREATE TABLE IF NOT EXISTS market_payouts (
  listing_id TEXT PRIMARY KEY,
  seller_id TEXT NOT NULL,
  buyer_id TEXT NOT NULL,
  buyer_name TEXT NOT NULL,
  item_category TEXT NOT NULL DEFAULT 'product',
  item_id TEXT NOT NULL,
  qty INTEGER NOT NULL,
  amount INTEGER NOT NULL,
  claimed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at_ms BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_payouts_seller ON market_payouts (seller_id, claimed);

CREATE TABLE IF NOT EXISTS trades (
  id TEXT PRIMARY KEY,
  from_uid TEXT NOT NULL,
  from_username TEXT NOT NULL,
  from_name TEXT NOT NULL,
  to_uid TEXT NOT NULL,
  to_username TEXT NOT NULL,
  to_name TEXT NOT NULL,
  from_offer JSONB NOT NULL DEFAULT '{"coins":0,"products":{},"materials":{},"decor":{}}'::jsonb,
  to_offer JSONB NOT NULL DEFAULT '{"coins":0,"products":{},"materials":{},"decor":{}}'::jsonb,
  from_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  to_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'open',
  created_at_ms BIGINT NOT NULL,
  updated_at_ms BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_trades_from ON trades (from_uid, updated_at_ms DESC);
CREATE INDEX IF NOT EXISTS idx_trades_to ON trades (to_uid, updated_at_ms DESC);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_username TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT,
  detail TEXT,
  created_at_ms BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_time ON audit_logs (created_at_ms DESC);

CREATE TABLE IF NOT EXISTS server_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at_ms BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_server_sessions_user ON server_sessions (user_id);

CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at_ms BIGINT NOT NULL,
  admin_email TEXT,
  via_pin_portal BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_user ON admin_sessions (user_id);

CREATE TABLE IF NOT EXISTS server_config (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at_ms BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS bank_accounts (
  user_id TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  updated_at_ms BIGINT NOT NULL
);
