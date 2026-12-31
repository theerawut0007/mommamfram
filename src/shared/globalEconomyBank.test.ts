import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ECONOMY_CYCLE_MS,
  GLOBAL_ECONOMY_STORAGE_KEY,
  MAX_FLASH_MULTIPLIER,
  MAX_PRICE_MULTIPLIER,
  MIN_FLASH_MULTIPLIER,
  MIN_PRICE_MULTIPLIER,
  advanceEconomyCycle,
  createInitialGlobalEconomy,
  loadGlobalEconomy,
  markFlashOrderFulfilled,
  tickGlobalEconomyIfDue,
} from './globalEconomy';
import {
  MAX_CREDIT_LIMIT_COINS,
  LOAN_TERM_MS,
  applyAutonomousInterest,
  autoDeductFromEarnings,
  borrowCoins,
  computeCreditLimit,
  depositToVault,
  executeWireTransfer,
  getTotalActiveDebt,
  loadBankAccount,
  processOverdueLoanStatuses,
  repayLoan,
} from './globalBank';
import { REGISTERED_USERS_STORAGE_KEY, loadRegisteredUsers } from './localSocial';
import { loadPersonalMailbox } from './localMailbox';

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

test('global economy fluctuates strictly within -40% to +80% and saves to farmGame_globalEconomy', () => {
  const ls = setupMockWindow();
  const start = 1_700_000_000_000;
  let eco = loadGlobalEconomy(start);
  assert.ok(ls.getItem(GLOBAL_ECONOMY_STORAGE_KEY), 'must persist under farmGame_globalEconomy');

  for (let i = 0; i < 25; i++) {
    eco = advanceEconomyCycle(eco, start + (i + 1) * ECONOMY_CYCLE_MS);
    for (const item of Object.values(eco.items)) {
      assert.ok(
        item.multiplier >= MIN_PRICE_MULTIPLIER && item.multiplier <= MAX_PRICE_MULTIPLIER,
        `${item.id} multiplier out of bounds: ${item.multiplier}`
      );
      assert.ok(item.changePct >= -40 && item.changePct <= 80, `${item.id} changePct out of bounds`);
    }
    for (const order of eco.flashOrders) {
      assert.ok(
        order.multiplier >= MIN_FLASH_MULTIPLIER && order.multiplier <= MAX_FLASH_MULTIPLIER,
        `flash order multiplier out of bounds: ${order.multiplier}`
      );
    }
  }
});

test('tickGlobalEconomyIfDue rolls over after 3 minutes and flash orders prevent double fulfill', () => {
  setupMockWindow();
  const t0 = 1_700_000_000_000;
  const initial = loadGlobalEconomy(t0);
  const before = tickGlobalEconomyIfDue(t0 + ECONOMY_CYCLE_MS - 1000);
  assert.equal(before.updated, false);
  const after = tickGlobalEconomyIfDue(t0 + ECONOMY_CYCLE_MS + 1000);
  assert.equal(after.updated, true);
  assert.equal(after.state.cycleIndex, initial.cycleIndex + 1);

  const order = after.state.flashOrders[0];
  const first = markFlashOrderFulfilled(order.id, 'u1', t0 + ECONOMY_CYCLE_MS + 2000);
  assert.equal(first.ok, true);
  const second = markFlashOrderFulfilled(order.id, 'u1', t0 + ECONOMY_CYCLE_MS + 3000);
  assert.equal(second.ok, false);
});

test('savings vault pays autonomous compound interest once per 3-minute cycle', () => {
  setupMockWindow();
  const t0 = 1_700_000_000_000;
  const eco = createInitialGlobalEconomy(t0);
  eco.savingsRatePct = 5.0;

  const dep = depositToVault('farmer_a', 'coins', 1000, t0);
  assert.equal(dep.ok, true);

  const tooSoon = applyAutonomousInterest('farmer_a', eco, t0 + ECONOMY_CYCLE_MS - 100);
  assert.equal(tooSoon.cyclesPaid, 0);
  assert.equal(tooSoon.account.savingsCoins, 1000);

  const paid = applyAutonomousInterest('farmer_a', eco, t0 + ECONOMY_CYCLE_MS * 2 + 50);
  assert.equal(paid.cyclesPaid, 2);
  assert.ok(paid.coinsInterest > 0);
  assert.equal(paid.account.savingsCoins, Math.round(1000 * Math.pow(1.05, 2)));
});

test('loans enforce strict 100,000 Coin maximum cap across single and multiple loans', () => {
  setupMockWindow();
  const t0 = 1_700_000_000_000;
  const eco = createInitialGlobalEconomy(t0);
  eco.loanRatePct = 8.0;

  assert.ok(computeCreditLimit(99, 850) <= MAX_CREDIT_LIMIT_COINS);

  const tooBig = borrowCoins('whale', 120000, 50, eco, t0);
  assert.equal(tooBig.ok, false);

  const first = borrowCoins('whale', 60000, 50, eco, t0);
  assert.equal(first.ok, true);
  assert.equal(first.ok && first.loan.maxCreditLimit, MAX_CREDIT_LIMIT_COINS);

  // Remaining debt is 64,800 (60k + 8% interest), so borrowing 40,000 must fail (exceeds 100,000 cap)
  const second = borrowCoins('whale', 40000, 50, eco, t0);
  assert.equal(second.ok, false);

  // At default credit score 650 (limit 93,000), remaining credit is 28,200 so 30,000 fails while 25,000 succeeds
  const overScoreLimit = borrowCoins('whale', 30000, 50, eco, t0);
  assert.equal(overScoreLimit.ok, false);

  const third = borrowCoins('whale', 25000, 50, eco, t0);
  assert.equal(third.ok, true);
  assert.ok(getTotalActiveDebt(loadBankAccount('whale', t0)) <= MAX_CREDIT_LIMIT_COINS);
});

test('overdue loans lower credit score, auto-deduct from earnings, and repayment boosts credit', () => {
  setupMockWindow();
  const t0 = 1_700_000_000_000;
  const eco = createInitialGlobalEconomy(t0);
  eco.loanRatePct = 10.0;

  const borrowed = borrowCoins('debtor', 1000, 20, eco, t0);
  assert.equal(borrowed.ok, true);
  if (!borrowed.ok) return;
  const initialScore = borrowed.account.creditScore;

  const afterDue = processOverdueLoanStatuses('debtor', t0 + LOAN_TERM_MS + 5000);
  assert.equal(afterDue.newlyOverdue, 1);
  assert.ok(afterDue.account.creditScore < initialScore);

  const deducted = autoDeductFromEarnings('debtor', 500, 'truck', t0 + LOAN_TERM_MS + 6000);
  assert.equal(deducted.deducted, 250);
  assert.equal(deducted.netCoins, 250);
  assert.equal(deducted.remainingDebt, 850);
  assert.ok(deducted.account.creditScore < afterDue.account.creditScore);

  const repaid = repayLoan('debtor', borrowed.loan.id, 850, t0 + LOAN_TERM_MS + 7000);
  assert.equal(repaid.ok, true);
  if (!repaid.ok) return;
  assert.equal(repaid.fullyPaid, true);
  assert.ok(repaid.account.creditScore > deducted.account.creditScore);
});

test('wire transfer updates sender and receiver statements, registeredUsers, and recipient mailbox', () => {
  const ls = setupMockWindow();
  ls.setItem(
    REGISTERED_USERS_STORAGE_KEY,
    JSON.stringify([
      {
        id: 'sender_1',
        username: 'alice',
        displayName: 'Alice',
        farmName: 'Alice Farm',
        level: 10,
        role: 'player',
        coins: 5000,
        lastSeenMs: Date.now(),
      },
      {
        id: 'recv_2',
        username: 'bob',
        displayName: 'Bob',
        farmName: 'Bob Farm',
        level: 8,
        role: 'player',
        coins: 1000,
        lastSeenMs: Date.now(),
      },
    ])
  );

  const res = executeWireTransfer({
    senderId: 'sender_1',
    senderName: 'Alice',
    receiverId: 'recv_2',
    receiverName: 'Bob',
    amount: 400,
    feePct: 2.5,
    memo: 'Seed payment',
    nowMs: 1_700_000_000_000,
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.fee, 10);
  assert.equal(res.totalDebit, 410);
  assert.equal(res.senderAccount.statements[0].type, 'transfer_out');
  assert.equal(res.senderAccount.statements[0].amount, -410);
  assert.equal(res.receiverAccount.statements[0].type, 'transfer_in');
  assert.equal(res.receiverAccount.statements[0].amount, 400);

  const bob = loadRegisteredUsers().find((u) => u.id === 'recv_2');
  assert.equal(bob?.coins, 1400);
  const bobMail = loadPersonalMailbox('recv_2');
  assert.equal(bobMail.length, 1);
  assert.equal(bobMail[0].rewards.coins, 400);
});
