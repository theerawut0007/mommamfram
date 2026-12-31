import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_LOCKOUT_MS,
  ADMIN_MAX_FAILED_ATTEMPTS,
  ADMIN_VERIFICATION_PIN,
  applyClawbackAmount,
  applyFailedAttempt,
  clearLocalPlayerBan,
  computeBanExpiresAt,
  formatBanRemaining,
  getLockoutRemainingSec,
  isAdminSessionValid,
  isBanActive,
  isValidAdminEmail,
  isValidAdminPin,
  loadLocalBanList,
  normalizeAdminPin,
  sanitizeAdminPin,
  setLocalPlayerBan,
  verifyAdminPinExact,
} from './adminAuth';

test('email and 6-digit PIN validators behave strictly', () => {
  assert.equal(isValidAdminEmail('admin@farmgame.com'), true);
  assert.equal(isValidAdminEmail('  Admin@FarmGame.com '), true);
  assert.equal(isValidAdminEmail('not-an-email'), false);
  assert.equal(isValidAdminEmail('a@b'), false);

  assert.equal(ADMIN_VERIFICATION_PIN, '040749');
  assert.equal(sanitizeAdminPin('12a3-4b56789'), '123456');
  assert.equal(sanitizeAdminPin('๐๔-๐๗ ๔๙'), '040749');
  assert.equal(normalizeAdminPin('  ๐๔๐๗๔๙  '), '040749');
  assert.equal(normalizeAdminPin(' 040749 '), '040749');
  assert.equal(isValidAdminPin('123456'), true);
  assert.equal(isValidAdminPin('040749'), true);
  assert.equal(isValidAdminPin('๐๔๐๗๔๙'), true);
  assert.equal(isValidAdminPin('12345'), false);
  assert.equal(isValidAdminPin('40749'), false);
  assert.equal(isValidAdminPin('12345a'), false);

  assert.equal(verifyAdminPinExact('040749'), true);
  assert.equal(verifyAdminPinExact(' 040749 '), true);
  assert.equal(verifyAdminPinExact('04 07 49'), true);
  assert.equal(verifyAdminPinExact('04-07-49'), true);
  assert.equal(verifyAdminPinExact('๐๔๐๗๔๙'), true);
  assert.equal(verifyAdminPinExact('  ๐๔-๐๗ ๔๙  '), true);
  assert.equal(verifyAdminPinExact('40749'), false);
  assert.equal(verifyAdminPinExact('040748'), false);
  assert.equal(verifyAdminPinExact('123456'), false);
  assert.equal(verifyAdminPinExact('000000'), false);
  assert.equal(verifyAdminPinExact('0407490'), false);
});

test('applyFailedAttempt locks for 60 seconds after 3 consecutive failures and resets after expiry', () => {
  const t0 = 1_000_000;
  let state = { failedAttempts: 0, lockedUntilMs: 0 };

  state = applyFailedAttempt(state, t0);
  assert.equal(state.failedAttempts, 1);
  assert.equal(state.lockedUntilMs, 0);

  state = applyFailedAttempt(state, t0 + 100);
  assert.equal(state.failedAttempts, 2);
  assert.equal(state.lockedUntilMs, 0);

  state = applyFailedAttempt(state, t0 + 200);
  assert.equal(state.failedAttempts, ADMIN_MAX_FAILED_ATTEMPTS);
  assert.equal(state.lockedUntilMs, t0 + 200 + ADMIN_LOCKOUT_MS);
  assert.equal(getLockoutRemainingSec(state.lockedUntilMs, t0 + 200), 60);
  assert.equal(getLockoutRemainingSec(state.lockedUntilMs, t0 + 30_200), 30);

  // While still locked, further calls keep the same lock
  const stillLocked = applyFailedAttempt(state, t0 + 1000);
  assert.equal(stillLocked.lockedUntilMs, state.lockedUntilMs);

  // Once expired, counter resets cleanly to 1
  const afterExpiry = applyFailedAttempt(state, state.lockedUntilMs + 1);
  assert.equal(afterExpiry.failedAttempts, 1);
  assert.equal(afterExpiry.lockedUntilMs, 0);
  assert.equal(getLockoutRemainingSec(state.lockedUntilMs, state.lockedUntilMs + 1), 0);
});

test('isAdminSessionValid checks auth flag, email, and expiry', () => {
  const now = 500_000;
  assert.equal(
    isAdminSessionValid(
      { isAdminAuthenticated: true, adminEmail: 'admin@farmgame.com', sessionExpiry: now + 10_000 },
      now
    ),
    true
  );
  assert.equal(
    isAdminSessionValid(
      { isAdminAuthenticated: true, adminEmail: 'admin@farmgame.com', sessionExpiry: now - 1 },
      now
    ),
    false
  );
  assert.equal(
    isAdminSessionValid(
      { isAdminAuthenticated: false, adminEmail: 'admin@farmgame.com', sessionExpiry: now + 10_000 },
      now
    ),
    false
  );
  assert.equal(
    isAdminSessionValid({ isAdminAuthenticated: true, adminEmail: null, sessionExpiry: now + 10_000 }, now),
    false
  );
  assert.equal(
    isAdminSessionValid(
      { isAdminAuthenticated: true, role: 'admin', adminEmail: 'admin@farmgame.com', sessionExpiry: now + 10_000 },
      now
    ),
    true
  );
  assert.equal(
    isAdminSessionValid(
      { isAdminAuthenticated: true, role: 'player', adminEmail: 'admin@farmgame.com', sessionExpiry: now + 10_000 },
      now
    ),
    false
  );
  assert.equal(
    isAdminSessionValid(
      { isAdminAuthenticated: true, role: 'admin', adminEmail: 'let009559@gmail.com', sessionExpiry: null },
      now
    ),
    true
  );
  assert.equal(
    isAdminSessionValid(
      { isAdminAuthenticated: false, role: 'admin', adminEmail: 'let009559@gmail.com', sessionExpiry: null },
      now
    ),
    false
  );
});

test('ban expiry, auto-lift, duration formatting, and clawback clamping work strictly', () => {
  const t0 = 1_700_000_000_000;
  assert.equal(computeBanExpiresAt('1h', t0), t0 + 3_600_000);
  assert.equal(computeBanExpiresAt('24h', t0), t0 + 86_400_000);
  assert.equal(computeBanExpiresAt('7d', t0), t0 + 7 * 86_400_000);
  assert.equal(computeBanExpiresAt('permanent', t0), null);

  assert.equal(isBanActive(false, null, t0), false);
  assert.equal(isBanActive(true, null, t0), true);
  assert.equal(isBanActive(true, t0 + 5_000, t0), true);
  assert.equal(isBanActive(true, t0, t0), false);
  assert.equal(isBanActive(true, t0 - 1, t0), false);

  assert.equal(formatBanRemaining(null, t0, 'en'), 'Permanent');
  assert.equal(formatBanRemaining(null, t0, 'th'), 'ถาวร');
  assert.equal(formatBanRemaining(t0 + 2 * 86_400_000 + 3 * 3_600_000, t0, 'en'), '2d 3h');
  assert.equal(formatBanRemaining(t0 + 5 * 3_600_000 + 12 * 60_000, t0, 'en'), '5h 12m');
  assert.equal(formatBanRemaining(t0 - 10, t0, 'en'), 'Expired');

  assert.equal(applyClawbackAmount(500, 120), 380);
  assert.equal(applyClawbackAmount(50, 999), 0);
  assert.equal(applyClawbackAmount(0, 10), 0);
  assert.equal(applyClawbackAmount(100, -50), 100);
});

test('localStorage ban list helpers persist ban/unban/mute cleanly', () => {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    get length() {
      return store.size;
    },
  };
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: mockStorage,
    sessionStorage: mockStorage,
  };
  try {
    setLocalPlayerBan('p1', { isBanned: true, banReason: 'spam', banExpiresAt: 9_999_999_999_999 });
    const loaded = loadLocalBanList();
    assert.equal(loaded.p1?.isBanned, true);
    assert.equal(loaded.p1?.banReason, 'spam');

    clearLocalPlayerBan('p1');
    const after = loadLocalBanList();
    assert.equal(after.p1?.isBanned, false);
    assert.equal(after.p1?.banReason, '');
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
});
