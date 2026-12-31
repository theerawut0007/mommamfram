import test from 'node:test';
import assert from 'node:assert/strict';
import {
  NEON_SCHEMA_SQL,
  buildNeonPoolConfig,
  isDirectDeletePruneCandidate,
  isValidStoreKey,
  mapDbRowToMarket,
  mapDbRowToPayout,
  mapDbRowToTrade,
  mapDbRowToUser,
} from './neon';

test('buildNeonPoolConfig enables TLS verification for remote Neon hosts', () => {
  const cfg = buildNeonPoolConfig('postgresql://user:pass@ep-cool-host.ap-southeast-1.aws.neon.tech/neondb?sslmode=require');
  assert.deepEqual(cfg.ssl, { rejectUnauthorized: true });
  assert.equal(cfg.max, 10);
});

test('buildNeonPoolConfig disables TLS for localhost Postgres', () => {
  const cfg = buildNeonPoolConfig('postgresql://postgres:postgres@localhost:5432/sunnyvale');
  assert.equal(cfg.ssl, false);
});

test('buildNeonPoolConfig respects sslmode=disable', () => {
  const cfg = buildNeonPoolConfig('postgresql://user:pass@example.com:5432/db?sslmode=disable');
  assert.equal(cfg.ssl, false);
});

test('buildNeonPoolConfig rejects empty URL', () => {
  assert.throws(() => buildNeonPoolConfig('   '), /DATABASE_URL is empty/);
});

test('isValidStoreKey enforces strict whitelist', () => {
  assert.equal(isValidStoreKey('globalEconomy'), true);
  assert.equal(isValidStoreKey('liveEvents'), true);
  assert.equal(isValidStoreKey('studioAssets'), true);
  assert.equal(isValidStoreKey('adminConfig'), false);
  assert.equal(isValidStoreKey('users; DROP TABLE users;--'), false);
});

test('NEON_SCHEMA_SQL contains all required tables', () => {
  const expected = [
    'users',
    'friend_requests',
    'chat_messages',
    'direct_messages',
    'market_listings',
    'market_payouts',
    'trades',
    'audit_logs',
    'server_sessions',
    'admin_sessions',
    'server_config',
    'bank_accounts',
  ];
  for (const table of expected) {
    assert.match(NEON_SCHEMA_SQL, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\b`));
  }
  assert.match(NEON_SCHEMA_SQL, /is_admin\s+BOOLEAN\s+NOT\s+NULL\s+DEFAULT\s+FALSE/);
  assert.match(NEON_SCHEMA_SQL, /ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE/);
});

test('mapDbRowToUser maps snake_case columns accurately', () => {
  const user = mapDbRowToUser({
    id: 'u_1',
    username: 'somchai',
    display_name: 'สมชาย',
    farm_name: 'ไร่สุขใจ',
    friend_code: 'SV-AB12',
    password_hash: 'salt:hash',
    recovery_hash: 'rsalt:rhash',
    role: 'player',
    banned: false,
    pending_coins: '150',
    level: '5',
    daily_streak: '3',
    friends: ['npc_lung_mommaem'],
    blocked: [],
    farm_state: { coins: 900, level: 5 },
    likes_count: '4',
    waters_count: '2',
    updated_at_ms: '1700000000000',
    created_at_ms: '1699999000000',
    is_npc: false,
  });
  assert.equal(user.id, 'u_1');
  assert.equal(user.displayName, 'สมชาย');
  assert.equal(user.pendingCoins, 150);
  assert.equal(user.level, 5);
  assert.equal(user.likesCount, 4);
  assert.equal(user.role, 'player');
  assert.equal(user.isAdmin, false);
  assert.deepEqual(user.friends, ['npc_lung_mommaem']);
  assert.equal((user.farmState as { coins: number }).coins, 900);

  const permAdmin = mapDbRowToUser({
    id: 'u_admin',
    username: 'owner',
    display_name: 'Owner',
    farm_name: 'HQ',
    friend_code: 'SV-0001',
    role: 'player',
    is_admin: true,
  });
  assert.equal(permAdmin.isAdmin, true);
  assert.equal(permAdmin.role, 'admin');

  const legacyAdmin = mapDbRowToUser({
    id: 'u_legacy_admin',
    username: 'mod',
    display_name: 'Mod',
    farm_name: 'ModFarm',
    friend_code: 'SV-0002',
    role: 'admin',
    is_admin: false,
  });
  assert.equal(legacyAdmin.isAdmin, true);
  assert.equal(legacyAdmin.role, 'admin');
});

test('mapDbRowToMarket, mapDbRowToPayout, mapDbRowToTrade map fields cleanly', () => {
  const m = mapDbRowToMarket({
    id: 'm_1',
    seller_id: 'u_1',
    seller_name: 'สมชาย',
    seller_username: 'somchai',
    item_category: 'material',
    item_id: 'nail',
    product_id: 'nail',
    qty: '3',
    price: '120',
    created_at_ms: '1700000000000',
    sold: false,
  });
  assert.equal(m.itemCategory, 'material');
  assert.equal(m.qty, 3);
  assert.equal(m.price, 120);

  const p = mapDbRowToPayout({
    listing_id: 'm_1',
    seller_id: 'u_1',
    buyer_id: 'u_2',
    buyer_name: 'สมหญิง',
    item_category: 'decor',
    item_id: 'fountain',
    qty: '1',
    amount: '500',
    claimed: false,
    created_at_ms: '1700000001000',
  });
  assert.equal(p.itemCategory, 'decor');
  assert.equal(p.amount, 500);
  assert.equal(p.claimed, false);

  const tr = mapDbRowToTrade({
    id: 'tr_1',
    from_uid: 'u_1',
    from_username: 'a',
    from_name: 'A',
    to_uid: 'u_2',
    to_username: 'b',
    to_name: 'B',
    from_offer: { coins: 100, products: { wheat: 2 }, materials: {}, decor: {} },
    to_offer: { coins: 0, products: { egg: 1 }, materials: {}, decor: {} },
    from_accepted: true,
    to_accepted: false,
    status: 'open',
    created_at_ms: '1700000000000',
    updated_at_ms: '1700000005000',
  });
  assert.deepEqual(tr.participants, ['u_1', 'u_2']);
  assert.equal(tr.fromAccepted, true);
  assert.equal(tr.toAccepted, false);
  assert.equal(tr.status, 'open');
  assert.equal(tr.fromOffer.coins, 100);
});

test('isDirectDeletePruneCandidate protects NPCs and recently created users', () => {
  const now = 1_700_000_010_000;
  assert.equal(isDirectDeletePruneCandidate({ isNpc: true, createdAtMs: now - 60_000 }, now), false);
  assert.equal(isDirectDeletePruneCandidate({ isNpc: false, createdAtMs: now - 1_000 }, now), false);
  assert.equal(isDirectDeletePruneCandidate({ isNpc: false, createdAtMs: now - 10_000 }, now), true);
  assert.equal(isDirectDeletePruneCandidate({ isNpc: false, createdAtMs: 0 }, now), true);
});
