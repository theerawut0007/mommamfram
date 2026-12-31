import assert from 'node:assert/strict';
import test from 'node:test';
import type { AuthUserProfile } from '../game/api';
import {
  GLOBAL_ADMIN_MAILS_STORAGE_KEY,
  claimAllLocalMailboxMessages,
  claimLocalMailboxMessage,
  claimedMailIdsKey,
  clearPersistedAuthSession,
  deleteLocalMailboxMessage,
  getAllTargetPlayers,
  getLocalUnreadMailboxCount,
  getMergedLocalMailbox,
  loadPersistedAuthSession,
  loadPersistedGuestMode,
  playerMailboxKey,
  savePersistedAuthSession,
  savePersistedGuestMode,
  sendLocalGlobalGift,
  sendLocalPersonalGift,
  upsertRegisteredPlayer,
} from './localMailbox';

function installMockWindow() {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  const mockWindow = {
    localStorage: mockStorage,
    dispatchEvent: () => true,
  };
  Object.defineProperty(globalThis, 'window', {
    value: mockWindow,
    configurable: true,
    writable: true,
  });
  return { store, mockStorage };
}

function makeUser(overrides: Partial<AuthUserProfile> = {}): AuthUserProfile {
  return {
    id: 'user_1',
    username: 'farmer1',
    displayName: 'Farmer One',
    farmName: 'Sunny Farm',
    friendCode: 'SV-1111',
    role: 'player',
    level: 12,
    dailyStreak: 1,
    lastDailyClaimKey: null,
    canClaimDaily: true,
    nextDailyRewardDay: 1,
    pendingCoins: 0,
    unreadMailboxCount: 0,
    ...overrides,
  };
}

test('persists and restores single login session and guest mode across reloads', () => {
  installMockWindow();
  assert.equal(loadPersistedAuthSession(), null);

  const adminUser = makeUser({ id: 'adm_1', username: 'boss', role: 'admin', level: 50 });
  savePersistedAuthSession(adminUser, 'tok_abc_123');

  const restored = loadPersistedAuthSession();
  assert.ok(restored);
  assert.equal(restored.isLoggedIn, true);
  assert.equal(restored.role, 'admin');
  assert.equal(restored.sessionToken, 'tok_abc_123');
  assert.equal(restored.currentUser.username, 'boss');

  savePersistedGuestMode(true);
  assert.equal(loadPersistedGuestMode(), true);
  savePersistedGuestMode(false);
  assert.equal(loadPersistedGuestMode(), false);

  clearPersistedAuthSession();
  assert.equal(loadPersistedAuthSession(), null);
});

test('getAllTargetPlayers merges active, local, and server accounts with active first', () => {
  installMockWindow();
  upsertRegisteredPlayer({
    id: 'local_2',
    username: 'alice',
    displayName: 'Alice',
    farmName: 'Alice Farm',
    level: 8,
    role: 'player',
    lastSeenMs: 1000,
    source: 'local',
  });

  const targets = getAllTargetPlayers({
    activePlayer: {
      id: 'active_99',
      username: 'owner',
      displayName: 'Owner',
      farmName: 'Main Farm',
      level: 25,
      role: 'admin',
    },
    serverUsers: [
      {
        id: 'srv_3',
        username: 'bob',
        displayName: 'Bob',
        farmName: 'Bob Ranch',
        friendCode: 'SV-9999',
        role: 'player',
        level: 14,
        lastSeenMs: 2000,
        createdAtMs: 1000,
        online: true,
        banned: false,
        banReason: '',
        mutedUntilMs: 0,
        coins: 1000,
        diamonds: 10,
        pendingCoins: 0,
        friendsCount: 0,
        likesCount: 0,
      },
    ],
  });

  assert.equal(targets.length, 3);
  assert.equal(targets[0].id, 'active_99');
  assert.equal(targets[0].source, 'active');
  assert.ok(targets.some((p) => p.id === 'local_2' && p.level === 8));
  assert.ok(targets.some((p) => p.id === 'srv_3' && p.username === 'bob'));
});

test('personal gift writes to playerMailbox_[userId], updates unread count, and prevents duplicate claim', () => {
  const { store } = installMockWindow();
  const sent = sendLocalPersonalGift('u_100', {
    fromName: 'GM',
    title: 'Welcome Bundle',
    message: 'Enjoy!',
    rewards: {
      coins: 5000,
      diamonds: 25,
      lures: 10,
      ores: { gold: 5 },
      materials: { plank: 4 },
    },
  });
  assert.equal(sent.ok, true);
  assert.ok(store.has(playerMailboxKey('u_100')));
  assert.equal(getLocalUnreadMailboxCount('u_100'), 1);
  assert.equal(getLocalUnreadMailboxCount('u_200'), 0);

  const mailId = sent.mail!.id;
  const firstClaim = claimLocalMailboxMessage('u_100', mailId);
  assert.equal(firstClaim.ok, true);
  assert.equal(firstClaim.rewards.coins, 5000);
  assert.equal(firstClaim.rewards.diamonds, 25);
  assert.equal(firstClaim.rewards.lures, 10);
  assert.deepEqual(firstClaim.rewards.ores, { gold: 5 });
  assert.deepEqual(firstClaim.rewards.materials, { plank: 4 });
  assert.equal(firstClaim.unreadCount, 0);

  const dupClaim = claimLocalMailboxMessage('u_100', mailId);
  assert.equal(dupClaim.ok, false);
  assert.ok(store.has(claimedMailIdsKey('u_100')));
});

test('global broadcast mail writes to globalAdminMails and isolates claims/deletes per user', () => {
  const { store } = installMockWindow();
  const globalRes = sendLocalGlobalGift({
    fromName: 'Admin Broadcast',
    title: 'Server Celebration',
    message: 'Free gems for everyone!',
    rewards: { coins: 1000, diamonds: 50, products: { wheat: 20 } },
  });
  assert.equal(globalRes.ok, true);
  assert.ok(store.has(GLOBAL_ADMIN_MAILS_STORAGE_KEY));

  // Both players see it as unread
  assert.equal(getLocalUnreadMailboxCount('p_a'), 1);
  assert.equal(getLocalUnreadMailboxCount('p_b'), 1);

  // Player A claims & deletes
  const gid = globalRes.mail!.id;
  const delBeforeClaim = deleteLocalMailboxMessage('p_a', gid);
  assert.equal(delBeforeClaim.ok, false);

  const claimA = claimLocalMailboxMessage('p_a', gid);
  assert.equal(claimA.ok, true);
  assert.equal(claimA.unreadCount, 0);
  const delA = deleteLocalMailboxMessage('p_a', gid);
  assert.equal(delA.ok, true);
  assert.equal(getMergedLocalMailbox('p_a').messages.length, 0);

  // Player B still has the unclaimed global gift
  assert.equal(getLocalUnreadMailboxCount('p_b'), 1);
  assert.equal(getMergedLocalMailbox('p_b').messages.length, 1);

  // Claim all merges multiple gifts
  sendLocalPersonalGift('p_b', {
    title: 'Bonus',
    message: 'Extra gift',
    rewards: { coins: 500, ores: { iron: 7 } },
  });
  assert.equal(getLocalUnreadMailboxCount('p_b'), 2);
  const claimAllB = claimAllLocalMailboxMessages('p_b');
  assert.equal(claimAllB.ok, true);
  assert.equal(claimAllB.claimedCount, 2);
  assert.equal(claimAllB.rewards.coins, 1500);
  assert.equal(claimAllB.rewards.diamonds, 50);
  assert.deepEqual(claimAllB.rewards.products, { wheat: 20 });
  assert.deepEqual(claimAllB.rewards.ores, { iron: 7 });
  assert.equal(claimAllB.unreadCount, 0);
});
