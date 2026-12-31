import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACTIVE_CALLS_STORAGE_KEY,
  acceptSharedCall,
  computeLiveCallDurationSec,
  endSharedCall,
  getActiveCallForUser,
  initiateSharedCall,
  toggleHoldSharedCall,
} from './localCallSignaling';
import {
  createGlobalTradeListing,
  loadDirectMessages,
  sendDirectMessage,
  toggleGlobalPostLike,
} from './localSocial';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

function setupMockWindow() {
  const ls = new MemoryStorage();
  const mockWin = {
    localStorage: ls,
    dispatchEvent: () => true,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  };
  (globalThis as unknown as { window: typeof mockWin; localStorage: Storage }).window = mockWin;
  (globalThis as unknown as { localStorage: Storage }).localStorage = ls;
  return ls;
}

test('cross-tab voice call signaling transitions ringing -> active -> held -> active -> ended', () => {
  const ls = setupMockWindow();
  const t0 = 1_700_000_000_000;

  const call = initiateSharedCall({
    callerId: 'player_a',
    callerName: 'Alice',
    callerAvatar: '🧑‍🌾',
    calleeId: 'player_b',
    calleeName: 'Bob',
    calleeAvatar: '🌻',
    nowMs: t0,
  });

  assert.ok(ls.getItem(ACTIVE_CALLS_STORAGE_KEY));
  const incomingForB = getActiveCallForUser('player_b', t0 + 1000);
  assert.equal(incomingForB?.callId, call.callId);
  assert.equal(incomingForB?.status, 'ringing');

  // Accept call at t0 + 2s
  const accepted = acceptSharedCall(call.callId, t0 + 2000);
  assert.equal(accepted?.status, 'active');
  assert.equal(computeLiveCallDurationSec(accepted!, t0 + 12000), 10);

  // Hold call at t0 + 12s -> timer pauses at 10s
  const held = toggleHoldSharedCall(call.callId, t0 + 12000);
  assert.equal(held?.status, 'held');
  assert.equal(computeLiveCallDurationSec(held!, t0 + 42000), 10);

  // Resume at t0 + 42s -> accumulates from 10s
  const resumed = toggleHoldSharedCall(call.callId, t0 + 42000);
  assert.equal(resumed?.status, 'active');
  assert.equal(computeLiveCallDurationSec(resumed!, t0 + 47000), 15);

  // End call -> cleared for both users
  endSharedCall(call.callId, 'player_a', t0 + 48000);
  assert.equal(getActiveCallForUser('player_a', t0 + 49000), null);
  assert.equal(getActiveCallForUser('player_b', t0 + 49000), null);
});

test('toggleGlobalPostLike tracks likes independently per player account', () => {
  setupMockWindow();
  const { post: target } = createGlobalTradeListing({
    sellerId: 'seller_1',
    sellerName: 'Farmer One',
    sellerAvatar: '🧑‍🌾',
    sellerLevel: 3,
    itemId: 'wheat',
    quantity: 5,
    priceCoins: 25,
    caption: 'Fresh wheat!',
  });
  const baseCount = target.likeCount;

  const afterA = toggleGlobalPostLike(target.id, 'user_a').find((p) => p.id === target.id)!;
  assert.equal(afterA.likeCount, baseCount + 1);
  assert.deepEqual(afterA.likedByUserIds, ['user_a']);

  const afterB = toggleGlobalPostLike(target.id, 'user_b').find((p) => p.id === target.id)!;
  assert.equal(afterB.likeCount, baseCount + 2);
  assert.deepEqual(afterB.likedByUserIds, ['user_a', 'user_b']);

  const afterAUnlike = toggleGlobalPostLike(target.id, 'user_a').find((p) => p.id === target.id)!;
  assert.equal(afterAUnlike.likeCount, baseCount + 1);
  assert.deepEqual(afterAUnlike.likedByUserIds, ['user_b']);
});

test('sendDirectMessage blocks empty payloads and deduplicates rapid identical sends', () => {
  setupMockWindow();
  const emptyRes = sendDirectMessage({
    senderId: 'player_a',
    senderName: 'Alice',
    receiverId: 'player_b',
    receiverName: 'Bob',
    text: '   ',
  });
  assert.equal(emptyRes, null);
  assert.equal(loadDirectMessages().length, 0);

  const first = sendDirectMessage({
    senderId: 'player_a',
    senderName: 'Alice',
    receiverId: 'player_b',
    receiverName: 'Bob',
    text: 'สวัสดีครับ Hello!',
  });
  assert.ok(first);
  const dup = sendDirectMessage({
    senderId: 'player_a',
    senderName: 'Alice',
    receiverId: 'player_b',
    receiverName: 'Bob',
    text: 'สวัสดีครับ Hello!',
  });
  assert.equal(dup?.id, first?.id);
  assert.equal(loadDirectMessages().length, 1);
});
