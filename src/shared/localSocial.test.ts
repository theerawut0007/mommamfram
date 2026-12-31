import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_CONTACTS } from '../game/phoneSocial';
import { playerMailboxKey } from './localMailbox';
import {
  DIRECT_MESSAGES_STORAGE_KEY,
  GLOBAL_SOCIAL_FEED_STORAGE_KEY,
  REGISTERED_USERS_STORAGE_KEY,
  buildChatRecipients,
  completeGlobalTradePurchase,
  createGlobalTradeListing,
  getConversationMessages,
  getUnreadDirectCounts,
  loadDirectMessages,
  loadGlobalSocialFeed,
  loadRegisteredUsers,
  makeConversationId,
  markConversationRead,
  sendDirectMessage,
  upsertRegisteredUser,
} from './localSocial';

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

test('direct messages use deterministic conversationId in farmGame_directMessages and track read state', () => {
  const { store } = installMockWindow();
  assert.equal(makeConversationId('user_b', 'user_a'), 'user_a_user_b');
  assert.equal(makeConversationId('user_a', 'user_b'), 'user_a_user_b');

  const sent = sendDirectMessage({
    senderId: 'user_a',
    senderName: 'Alice',
    receiverId: 'user_b',
    receiverName: 'Bob',
    text: 'Hi Bob!',
  });

  assert.ok(sent);
  assert.equal(sent.conversationId, 'user_a_user_b');
  assert.equal(sent.isRead, false);
  assert.ok(store.has(DIRECT_MESSAGES_STORAGE_KEY));

  // Bob sees the message and unread count = 1
  const bobThread = getConversationMessages('user_b', 'user_a');
  assert.equal(bobThread.length, 1);
  assert.equal(bobThread[0].text, 'Hi Bob!');
  assert.equal(getUnreadDirectCounts('user_b').total, 1);
  assert.equal(getUnreadDirectCounts('user_a').total, 0);

  // Marking read clears Bob's unread badge
  markConversationRead('user_b', 'user_a');
  assert.equal(getUnreadDirectCounts('user_b').total, 0);
  assert.equal(loadDirectMessages()[0].isRead, true);
});

test('buildChatRecipients lists registeredUsers excluding self', () => {
  installMockWindow();
  upsertRegisteredUser({
    id: 'p_1',
    username: 'alice',
    displayName: 'Alice',
    farmName: 'Alice Farm',
    level: 10,
    role: 'player',
    lastSeenMs: Date.now(),
  });
  upsertRegisteredUser({
    id: 'p_2',
    username: 'bob',
    displayName: 'Bob',
    farmName: 'Bob Ranch',
    level: 14,
    role: 'player',
    lastSeenMs: Date.now(),
  });

  const recipients = buildChatRecipients({
    currentUserId: 'p_1',
    baseContacts: DEFAULT_CONTACTS,
  });
  assert.ok(!recipients.some((r) => r.id === 'p_1'));
  assert.ok(recipients.some((r) => r.id === 'p_2'));
});

test('global trade listings save to farmGame_globalSocialFeed, prevent self/double buy, and credit seller', () => {
  const { store } = installMockWindow();
  upsertRegisteredUser({
    id: 'seller_1',
    username: 'seller',
    displayName: 'Seller Farm',
    farmName: 'Gold Barn',
    level: 20,
    role: 'player',
    coins: 500,
    earnedCoins: 0,
    lastSeenMs: Date.now(),
  });

  const { post } = createGlobalTradeListing({
    sellerId: 'seller_1',
    sellerName: 'Seller Farm',
    sellerAvatar: '🧑‍🌾',
    sellerLevel: 20,
    itemId: 'milk',
    quantity: 3,
    priceCoins: 240,
    caption: 'Fresh milk!',
  });

  assert.ok(store.has(GLOBAL_SOCIAL_FEED_STORAGE_KEY));
  assert.equal(post.postId, post.id);
  assert.equal(post.sellerId, 'seller_1');
  assert.equal(post.itemId, 'milk');
  assert.equal(post.quantity, 3);
  assert.equal(post.priceCoins, 240);
  assert.equal(post.status, 'available');

  // Another player sees the listing sorted newest first
  const visible = loadGlobalSocialFeed();
  assert.equal(visible[0].postId, post.postId);

  // Seller cannot buy own post
  const selfBuy = completeGlobalTradePurchase({
    postId: post.postId!,
    buyerId: 'seller_1',
    buyerName: 'Seller Farm',
  });
  assert.equal(selfBuy.ok, false);

  // Buyer buys successfully
  const buyerRes = completeGlobalTradePurchase({
    postId: post.postId!,
    buyerId: 'buyer_2',
    buyerName: 'Buyer Two',
  });
  assert.equal(buyerRes.ok, true);
  assert.equal(buyerRes.post.status, 'sold');
  assert.equal(buyerRes.post.market?.sold, true);

  // Double-buy is blocked
  const dupRes = completeGlobalTradePurchase({
    postId: post.postId!,
    buyerId: 'buyer_3',
    buyerName: 'Buyer Three',
  });
  assert.equal(dupRes.ok, false);

  // Seller credited in registeredUsers + seller mailbox queue
  assert.ok(store.has(REGISTERED_USERS_STORAGE_KEY));
  const seller = loadRegisteredUsers().find((u) => u.id === 'seller_1');
  assert.equal(seller?.coins, 740);
  assert.equal(seller?.earnedCoins, 240);
  assert.ok(store.has(playerMailboxKey('seller_1')));
});
