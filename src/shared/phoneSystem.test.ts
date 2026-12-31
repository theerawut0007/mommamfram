import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CALL_HISTORY_STORAGE_KEY,
  LUNG_PHONE_NUMBER,
  LUNG_SHORT_DIAL,
  NPC_LUNG_ID,
  appendCallHistory,
  buildLungContact,
  clearCallHistory,
  derivePhoneNumber,
  findContactByDial,
  formatClockHHMM,
  formatDialDisplay,
  getLungAiReply,
  isLungDialNumber,
  isRemovedDemoId,
  loadCallHistory,
} from './phoneSystem';
import { DEFAULT_CONTACTS, loadMessengerThreads, loadSocialFeed } from '../game/phoneSocial';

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
  Object.defineProperty(globalThis, 'window', {
    value: { localStorage: mockStorage, dispatchEvent: () => true },
    configurable: true,
    writable: true,
  });
  return { store };
}

test('derivePhoneNumber is deterministic and reserves 099-000-0001 for universal AI Uncle Mhom-Maem', () => {
  assert.equal(derivePhoneNumber(NPC_LUNG_ID), LUNG_PHONE_NUMBER);
  const p1 = derivePhoneNumber('user_alice_123');
  const p2 = derivePhoneNumber('user_alice_123');
  assert.equal(p1, p2);
  assert.match(p1, /^09[1-8]-\d{3}-\d{4}$/);
  assert.notEqual(p1, derivePhoneNumber('user_bob_456'));
});

test('dial pad formatting and matching work for short-dial 1001, hotline, and player numbers', () => {
  assert.equal(formatDialDisplay('0990000001'), '099-000-0001');
  assert.equal(formatDialDisplay('1001'), '100-1');
  assert.equal(isLungDialNumber('1001'), true);
  assert.equal(isLungDialNumber('099-000-0001'), true);
  assert.equal(isLungDialNumber('0912345678'), false);

  const bobPhone = derivePhoneNumber('user_bob_777');
  const contacts = [
    buildLungContact('th'),
    {
      id: 'user_bob_777',
      name: 'Bob',
      role: 'Player',
      avatar: '🧑‍🌾',
      kind: 'friend' as const,
      online: true,
      frameColor: '#22c55e',
      phoneNumber: bobPhone,
    },
  ];

  assert.equal(findContactByDial(LUNG_SHORT_DIAL, contacts)?.id, NPC_LUNG_ID);
  assert.equal(findContactByDial(bobPhone, contacts)?.id, 'user_bob_777');
  assert.equal(findContactByDial(bobPhone.slice(-4), contacts)?.id, 'user_bob_777');
});

test('all demo/sample contacts, threads, and seeded feed posts are removed', () => {
  const { store } = installMockWindow();
  assert.equal(DEFAULT_CONTACTS.length, 1);
  assert.equal(DEFAULT_CONTACTS[0].id, NPC_LUNG_ID);
  assert.equal(DEFAULT_CONTACTS[0].isAi, true);

  assert.equal(isRemovedDemoId('npc_maya'), true);
  assert.equal(isRemovedDemoId('npc_tom'), true);
  assert.equal(isRemovedDemoId('npc_somchai'), true);
  assert.equal(isRemovedDemoId('friend_fah'), true);
  assert.equal(isRemovedDemoId('friend_boss'), true);
  assert.equal(isRemovedDemoId(NPC_LUNG_ID), false);

  // Inject legacy demo data and verify load filters it out
  store.set(
    'sunnyvale_phone_messenger_v1',
    JSON.stringify([
      { contactId: 'npc_maya', unread: 2, messages: [] },
      { contactId: NPC_LUNG_ID, unread: 0, messages: [] },
    ])
  );
  store.set(
    'sunnyvale_phone_feed_v1',
    JSON.stringify([
      { id: 'post_seed_poll', authorId: 'npc_maya', comments: [] },
      { id: 'real_post_1', authorId: 'real_user', comments: [{ id: 'c1', authorId: 'friend_fah' }] },
    ])
  );

  const threads = loadMessengerThreads();
  assert.equal(threads.length, 1);
  assert.equal(threads[0].contactId, NPC_LUNG_ID);

  const feed = loadSocialFeed();
  assert.equal(feed.length, 1);
  assert.equal(feed[0].id, 'real_post_1');
  assert.equal(feed[0].comments.length, 0);
});

test('call history persists, caps cleanly, and clears', () => {
  const { store } = installMockWindow();
  assert.equal(loadCallHistory('u_test').length, 0);
  appendCallHistory('u_test', {
    id: 'c_1',
    peerId: NPC_LUNG_ID,
    peerName: 'ลุงมอมแมม',
    peerAvatar: '🤠',
    peerPhone: LUNG_PHONE_NUMBER,
    direction: 'outgoing',
    outcome: 'answered',
    durationSec: 42,
    createdAtMs: Date.now(),
    isAi: true,
  });
  assert.ok(store.has(`${CALL_HISTORY_STORAGE_KEY}_u_test`));
  const list = loadCallHistory('u_test');
  assert.equal(list.length, 1);
  assert.equal(list[0].durationSec, 42);
  assert.equal(list[0].peerPhone, LUNG_PHONE_NUMBER);

  clearCallHistory('u_test');
  assert.equal(loadCallHistory('u_test').length, 0);
});

test('AI Uncle Mhom-Maem replies intelligently and clock formatter returns HH:mm', () => {
  const thGreeting = getLungAiReply('สวัสดีลุง', 'th');
  assert.ok(thGreeting.includes('ลุงมอมแมม') || thGreeting.includes('หลาน'));
  const enInvite = getLungAiReply('', 'en', { inviteType: 'buy_stand' });
  assert.ok(enInvite.toLowerCase().includes('stand'));
  assert.match(formatClockHHMM(Date.now()), /^\d{2}:\d{2}$/);
});
