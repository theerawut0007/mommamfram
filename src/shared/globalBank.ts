import { ECONOMY_CYCLE_MS, type GlobalEconomyState } from './globalEconomy';
import { sendLocalPersonalGift } from './localMailbox';
import {
  REGISTERED_USERS_STORAGE_KEY,
  REGISTERED_USERS_UPDATED_EVENT,
  loadRegisteredUsers,
} from './localSocial';

import { scheduleNeonBankPush } from './neonBridge';

export const GLOBAL_BANK_STORAGE_KEY = 'farmGame_globalBank_v1';
export const GLOBAL_BANK_UPDATED_EVENT = 'sunnyvale:bank-updated';

// Strict maximum borrowing limit across all active loans per player
export const MAX_CREDIT_LIMIT_COINS = 100000;
export const MIN_CREDIT_SCORE = 300;
export const MAX_CREDIT_SCORE = 850;
export const DEFAULT_CREDIT_SCORE = 650;
export const LOAN_TERM_MS = ECONOMY_CYCLE_MS * 8; // 24 minutes (8 economy cycles)
export const MAX_STATEMENTS_PER_ACCOUNT = 80;

export type BankLoanStatus = 'active' | 'overdue' | 'paid';

export interface BankLoan {
  id: string;
  principal: number;
  interestRate: number; // percentage, e.g. 8.5
  remainingDebt: number;
  maxCreditLimit: number; // strictly 100000
  issuedAt: number;
  dueDate: number;
  status: BankLoanStatus;
  autoDeductedTotal: number;
}

export type BankStatementType =
  | 'deposit'
  | 'withdraw'
  | 'interest'
  | 'loan_borrow'
  | 'loan_repay'
  | 'loan_auto_deduct'
  | 'transfer_out'
  | 'transfer_in'
  | 'market_sale'
  | 'flash_order';

export interface BankStatementEntry {
  id: string;
  type: BankStatementType;
  currency: 'coins' | 'diamonds';
  amount: number; // positive credit, negative debit
  fee?: number;
  counterparty?: string;
  memo: string;
  timestamp: number;
}

export interface BankAccount {
  userId: string;
  savingsCoins: number;
  savingsDiamonds: number;
  lastInterestAtMs: number;
  creditScore: number;
  loans: BankLoan[];
  statements: BankStatementEntry[];
}

interface BankStoreData {
  version: 1;
  accounts: Record<string, BankAccount>;
}

function safeStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function emitBankUpdated(userId?: string) {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(GLOBAL_BANK_UPDATED_EVENT, { detail: { userId } }));
  } catch {
    // ignore dispatch errors
  }
}

function loadStore(): BankStoreData {
  const storage = safeStorage();
  if (!storage) return { version: 1, accounts: {} };
  try {
    const raw = storage.getItem(GLOBAL_BANK_STORAGE_KEY);
    if (!raw) return { version: 1, accounts: {} };
    const parsed = JSON.parse(raw) as BankStoreData;
    if (parsed && parsed.version === 1 && parsed.accounts && typeof parsed.accounts === 'object') {
      return parsed;
    }
  } catch {
    // ignore malformed store
  }
  return { version: 1, accounts: {} };
}

function saveStore(store: BankStoreData, userId?: string) {
  const storage = safeStorage();
  if (!storage) return;
  try {
    storage.setItem(GLOBAL_BANK_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota errors
  }
  emitBankUpdated(userId);
}

function clampScore(score: number): number {
  return Math.max(MIN_CREDIT_SCORE, Math.min(MAX_CREDIT_SCORE, Math.round(score)));
}

function pushStatement(acc: BankAccount, entry: Omit<BankStatementEntry, 'id'>): BankAccount {
  const full: BankStatementEntry = {
    id: `tx_${entry.timestamp}_${Math.random().toString(36).slice(2, 6)}`,
    ...entry,
  };
  return {
    ...acc,
    statements: [full, ...(acc.statements || [])].slice(0, MAX_STATEMENTS_PER_ACCOUNT),
  };
}

export function createEmptyBankAccount(userId: string, nowMs: number = Date.now()): BankAccount {
  return {
    userId,
    savingsCoins: 0,
    savingsDiamonds: 0,
    lastInterestAtMs: nowMs,
    creditScore: DEFAULT_CREDIT_SCORE,
    loans: [],
    statements: [],
  };
}

export function loadBankAccount(userId: string, nowMs: number = Date.now()): BankAccount {
  const cleanId = String(userId || 'local_player').trim();
  const store = loadStore();
  const existing = store.accounts[cleanId];
  if (existing) {
    return {
      userId: cleanId,
      savingsCoins: Math.max(0, Math.round(existing.savingsCoins || 0)),
      savingsDiamonds: Math.max(0, Math.round(existing.savingsDiamonds || 0)),
      lastInterestAtMs: Number(existing.lastInterestAtMs || nowMs),
      creditScore: clampScore(existing.creditScore ?? DEFAULT_CREDIT_SCORE),
      loans: Array.isArray(existing.loans)
        ? existing.loans.map((l) => ({ ...l, maxCreditLimit: MAX_CREDIT_LIMIT_COINS }))
        : [],
      statements: Array.isArray(existing.statements) ? existing.statements : [],
    };
  }
  return createEmptyBankAccount(cleanId, nowMs);
}

function saveBankAccount(acc: BankAccount): BankAccount {
  const store = loadStore();
  store.accounts[acc.userId] = acc;
  saveStore(store, acc.userId);
  scheduleNeonBankPush(acc);
  return acc;
}

/**
 * Computes borrowing cap scaled by farm level and credit score,
 * strictly clamped to MAX_CREDIT_LIMIT_COINS (100,000 Coins).
 */
export function computeCreditLimit(level: number, creditScore: number): number {
  const safeLevel = Math.max(1, Math.round(level || 1));
  const safeScore = clampScore(creditScore);
  // Base scales from 10,000 up to 100,000 by level 20+ and credit score factor
  const levelFactor = Math.min(1, 0.2 + (safeLevel - 1) * 0.045);
  const scoreFactor = 0.55 + ((safeScore - MIN_CREDIT_SCORE) / (MAX_CREDIT_SCORE - MIN_CREDIT_SCORE)) * 0.6;
  const rawLimit = MAX_CREDIT_LIMIT_COINS * levelFactor * scoreFactor;
  const rounded = Math.round(rawLimit / 1000) * 1000;
  return Math.max(5000, Math.min(MAX_CREDIT_LIMIT_COINS, rounded));
}

export function getTotalActiveDebt(acc: BankAccount): number {
  return acc.loans
    .filter((l) => l.status !== 'paid' && l.remainingDebt > 0)
    .reduce((sum, l) => sum + Math.round(l.remainingDebt), 0);
}

export function getOverdueLoans(acc: BankAccount): BankLoan[] {
  return acc.loans.filter((l) => l.status === 'overdue' && l.remainingDebt > 0);
}

export function recordBankStatement(
  userId: string,
  entry: Omit<BankStatementEntry, 'id'>
): BankAccount {
  const acc = loadBankAccount(userId, entry.timestamp);
  return saveBankAccount(pushStatement(acc, entry));
}

export function depositToVault(
  userId: string,
  currency: 'coins' | 'diamonds',
  amount: number,
  nowMs: number = Date.now()
): { ok: true; account: BankAccount; amount: number } | { ok: false; errorTh: string; errorEn: string } {
  const cleanAmt = Math.floor(amount);
  if (!Number.isFinite(cleanAmt) || cleanAmt <= 0) {
    return { ok: false, errorTh: 'กรุณาระบุจำนวนเงินมากกว่า 0', errorEn: 'Enter an amount greater than 0' };
  }
  let acc = loadBankAccount(userId, nowMs);
  acc = {
    ...acc,
    savingsCoins: currency === 'coins' ? acc.savingsCoins + cleanAmt : acc.savingsCoins,
    savingsDiamonds: currency === 'diamonds' ? acc.savingsDiamonds + cleanAmt : acc.savingsDiamonds,
    lastInterestAtMs: acc.savingsCoins === 0 && acc.savingsDiamonds === 0 ? nowMs : acc.lastInterestAtMs,
  };
  acc = pushStatement(acc, {
    type: 'deposit',
    currency,
    amount: cleanAmt,
    memo: currency === 'coins' ? 'ฝากเหรียญเข้าบัญชีออมทรัพย์' : 'ฝากเพชรเข้าตู้นิรภัย',
    timestamp: nowMs,
  });
  return { ok: true, account: saveBankAccount(acc), amount: cleanAmt };
}

export function withdrawFromVault(
  userId: string,
  currency: 'coins' | 'diamonds',
  amount: number,
  nowMs: number = Date.now()
): { ok: true; account: BankAccount; amount: number } | { ok: false; errorTh: string; errorEn: string } {
  const cleanAmt = Math.floor(amount);
  if (!Number.isFinite(cleanAmt) || cleanAmt <= 0) {
    return { ok: false, errorTh: 'กรุณาระบุจำนวนเงินมากกว่า 0', errorEn: 'Enter an amount greater than 0' };
  }
  let acc = loadBankAccount(userId, nowMs);
  const avail = currency === 'coins' ? acc.savingsCoins : acc.savingsDiamonds;
  if (cleanAmt > avail) {
    return { ok: false, errorTh: 'ยอดเงินฝากในธนาคารไม่เพียงพอ', errorEn: 'Insufficient vault balance' };
  }
  acc = {
    ...acc,
    savingsCoins: currency === 'coins' ? acc.savingsCoins - cleanAmt : acc.savingsCoins,
    savingsDiamonds: currency === 'diamonds' ? acc.savingsDiamonds - cleanAmt : acc.savingsDiamonds,
  };
  acc = pushStatement(acc, {
    type: 'withdraw',
    currency,
    amount: -cleanAmt,
    memo: currency === 'coins' ? 'ถอนเหรียญจากบัญชีออมทรัพย์' : 'ถอนเพชรจากตู้นิรภัย',
    timestamp: nowMs,
  });
  return { ok: true, account: saveBankAccount(acc), amount: cleanAmt };
}

/**
 * Autonomously pays compound interest for each elapsed 3-minute economy cycle.
 */
export function applyAutonomousInterest(
  userId: string,
  eco: GlobalEconomyState,
  nowMs: number = Date.now()
): { account: BankAccount; coinsInterest: number; diamondsInterest: number; cyclesPaid: number } {
  let acc = loadBankAccount(userId, nowMs);
  const elapsed = nowMs - acc.lastInterestAtMs;
  const cyclesPaid = Math.floor(elapsed / ECONOMY_CYCLE_MS);
  if (cyclesPaid <= 0) {
    return { account: acc, coinsInterest: 0, diamondsInterest: 0, cyclesPaid: 0 };
  }

  const cappedCycles = Math.min(cyclesPaid, 24);
  const rate = Math.max(0.005, eco.savingsRatePct / 100);
  let coinsInterest = 0;
  let diamondsInterest = 0;

  if (acc.savingsCoins > 0) {
    const compounded = Math.round(acc.savingsCoins * Math.pow(1 + rate, cappedCycles));
    coinsInterest = Math.max(1, compounded - acc.savingsCoins);
    acc = { ...acc, savingsCoins: acc.savingsCoins + coinsInterest };
    acc = pushStatement(acc, {
      type: 'interest',
      currency: 'coins',
      amount: coinsInterest,
      memo: `ดอกเบี้ยทบต้นอัตโนมัติ ${eco.savingsRatePct.toFixed(2)}% ×${cappedCycles}`,
      timestamp: nowMs,
    });
  }

  if (acc.savingsDiamonds >= 20) {
    const dRate = rate * 0.4;
    const compoundedD = Math.floor(acc.savingsDiamonds * Math.pow(1 + dRate, cappedCycles));
    diamondsInterest = Math.max(0, compoundedD - acc.savingsDiamonds);
    if (diamondsInterest > 0) {
      acc = { ...acc, savingsDiamonds: acc.savingsDiamonds + diamondsInterest };
      acc = pushStatement(acc, {
        type: 'interest',
        currency: 'diamonds',
        amount: diamondsInterest,
        memo: `ดอกเบี้ยเพชรอัตโนมัติ ×${cappedCycles}`,
        timestamp: nowMs,
      });
    }
  }

  acc = { ...acc, lastInterestAtMs: acc.lastInterestAtMs + cyclesPaid * ECONOMY_CYCLE_MS };
  return { account: saveBankAccount(acc), coinsInterest, diamondsInterest, cyclesPaid: cappedCycles };
}

export function processOverdueLoanStatuses(
  userId: string,
  nowMs: number = Date.now()
): { account: BankAccount; newlyOverdue: number } {
  let acc = loadBankAccount(userId, nowMs);
  let newlyOverdue = 0;
  const nextLoans = acc.loans.map((loan) => {
    if (loan.status === 'active' && loan.remainingDebt > 0 && nowMs > loan.dueDate) {
      newlyOverdue += 1;
      return { ...loan, status: 'overdue' as BankLoanStatus };
    }
    return loan;
  });

  if (newlyOverdue > 0) {
    acc = {
      ...acc,
      loans: nextLoans,
      creditScore: clampScore(acc.creditScore - newlyOverdue * 30),
    };
    saveBankAccount(acc);
  }
  return { account: acc, newlyOverdue };
}

export function borrowCoins(
  userId: string,
  amount: number,
  level: number,
  eco: GlobalEconomyState,
  nowMs: number = Date.now()
):
  | { ok: true; account: BankAccount; loan: BankLoan; creditLimit: number }
  | { ok: false; errorTh: string; errorEn: string } {
  const cleanAmt = Math.floor(amount);
  if (!Number.isFinite(cleanAmt) || cleanAmt <= 0) {
    return { ok: false, errorTh: 'กรุณาระบุยอดกู้มากกว่า 0 เหรียญ', errorEn: 'Loan amount must be greater than 0' };
  }

  let acc = loadBankAccount(userId, nowMs);
  const creditLimit = Math.min(MAX_CREDIT_LIMIT_COINS, computeCreditLimit(level, acc.creditScore));
  const currentDebt = getTotalActiveDebt(acc);
  const availableCredit = Math.max(0, Math.min(MAX_CREDIT_LIMIT_COINS, creditLimit) - currentDebt);

  if (cleanAmt > MAX_CREDIT_LIMIT_COINS || currentDebt + cleanAmt > MAX_CREDIT_LIMIT_COINS) {
    return {
      ok: false,
      errorTh: `เกินวงเงินสูงสุด ${MAX_CREDIT_LIMIT_COINS.toLocaleString()} เหรียญต่อผู้เล่น`,
      errorEn: `Exceeds maximum credit cap of ${MAX_CREDIT_LIMIT_COINS.toLocaleString()} Coins`,
    };
  }
  if (cleanAmt > availableCredit) {
    return {
      ok: false,
      errorTh: `วงเงินคงเหลือไม่พอ (กู้ได้อีก ${availableCredit.toLocaleString()} เหรียญ)`,
      errorEn: `Exceeds available credit (${availableCredit.toLocaleString()} Coins left)`,
    };
  }

  const interestRate = Math.max(4, Math.min(18, Math.round(eco.loanRatePct * 100) / 100));
  const totalDue = Math.round(cleanAmt * (1 + interestRate / 100));
  const loan: BankLoan = {
    id: `loan_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
    principal: cleanAmt,
    interestRate,
    remainingDebt: totalDue,
    maxCreditLimit: MAX_CREDIT_LIMIT_COINS,
    issuedAt: nowMs,
    dueDate: nowMs + LOAN_TERM_MS,
    status: 'active',
    autoDeductedTotal: 0,
  };

  acc = {
    ...acc,
    loans: [loan, ...acc.loans],
  };
  acc = pushStatement(acc, {
    type: 'loan_borrow',
    currency: 'coins',
    amount: cleanAmt,
    memo: `กู้เงินสินเชื่อ ${cleanAmt.toLocaleString()} (ดอกเบี้ย ${interestRate}%)`,
    timestamp: nowMs,
  });

  return { ok: true, account: saveBankAccount(acc), loan, creditLimit };
}

export function repayLoan(
  userId: string,
  loanId: string,
  amount: number,
  nowMs: number = Date.now()
):
  | { ok: true; account: BankAccount; paid: number; fullyPaid: boolean }
  | { ok: false; errorTh: string; errorEn: string } {
  const cleanAmt = Math.floor(amount);
  if (!Number.isFinite(cleanAmt) || cleanAmt <= 0) {
    return { ok: false, errorTh: 'กรุณาระบุยอดชำระมากกว่า 0', errorEn: 'Repayment must be greater than 0' };
  }
  let acc = loadBankAccount(userId, nowMs);
  const idx = acc.loans.findIndex((l) => l.id === loanId);
  if (idx < 0) {
    return { ok: false, errorTh: 'ไม่พบสัญญากู้นี้', errorEn: 'Loan not found' };
  }
  const target = acc.loans[idx];
  if (target.status === 'paid' || target.remainingDebt <= 0) {
    return { ok: false, errorTh: 'สัญญากู้นี้ชำระครบแล้ว', errorEn: 'Loan is already paid off' };
  }
  const paid = Math.min(cleanAmt, Math.round(target.remainingDebt));
  const nextDebt = Math.max(0, Math.round(target.remainingDebt) - paid);
  const fullyPaid = nextDebt === 0;
  const wasOverdue = target.status === 'overdue';

  const updatedLoan: BankLoan = {
    ...target,
    remainingDebt: nextDebt,
    status: fullyPaid ? 'paid' : target.status,
  };
  const nextLoans = [...acc.loans];
  nextLoans[idx] = updatedLoan;

  acc = {
    ...acc,
    loans: nextLoans,
    creditScore: fullyPaid ? clampScore(acc.creditScore + (wasOverdue ? 8 : 18)) : acc.creditScore,
  };
  acc = pushStatement(acc, {
    type: 'loan_repay',
    currency: 'coins',
    amount: -paid,
    memo: fullyPaid ? 'ปิดบัญชีสินเชื่อครบถ้วน' : `ชำระหนี้สินเชื่อบางส่วน (คงเหลือ ${nextDebt.toLocaleString()})`,
    timestamp: nowMs,
  });

  return { ok: true, account: saveBankAccount(acc), paid, fullyPaid };
}

/**
 * Autonomously deducts overdue loan installments from incoming Truck or Roadside Shop earnings.
 * Deducts up to 50% of gross earnings (capped at remaining overdue debt) and lowers Credit Score.
 */
export function autoDeductFromEarnings(
  userId: string,
  grossCoins: number,
  source: 'truck' | 'roadside',
  nowMs: number = Date.now()
): { deducted: number; netCoins: number; remainingDebt: number; account: BankAccount } {
  const cleanGross = Math.max(0, Math.floor(grossCoins));
  let acc = processOverdueLoanStatuses(userId, nowMs).account;
  if (cleanGross <= 0) {
    return { deducted: 0, netCoins: 0, remainingDebt: getTotalActiveDebt(acc), account: acc };
  }

  const overdueList = getOverdueLoans(acc);
  if (overdueList.length === 0) {
    return { deducted: 0, netCoins: cleanGross, remainingDebt: getTotalActiveDebt(acc), account: acc };
  }

  let budget = Math.max(1, Math.min(cleanGross, Math.ceil(cleanGross * 0.5)));
  let totalDeducted = 0;

  const nextLoans = acc.loans.map((loan) => {
    if (budget <= 0 || loan.status !== 'overdue' || loan.remainingDebt <= 0) return loan;
    const take = Math.min(budget, Math.round(loan.remainingDebt));
    budget -= take;
    totalDeducted += take;
    const nextDebt = Math.max(0, Math.round(loan.remainingDebt) - take);
    return {
      ...loan,
      remainingDebt: nextDebt,
      autoDeductedTotal: (loan.autoDeductedTotal || 0) + take,
      status: (nextDebt === 0 ? 'paid' : 'overdue') as BankLoanStatus,
    };
  });

  if (totalDeducted > 0) {
    acc = {
      ...acc,
      loans: nextLoans,
      creditScore: clampScore(acc.creditScore - 10),
    };
    const sourceLabel = source === 'truck' ? 'รถกระบะส่งของ' : 'แผงขายของริมทาง';
    acc = pushStatement(acc, {
      type: 'loan_auto_deduct',
      currency: 'coins',
      amount: -totalDeducted,
      memo: `หักหนี้เกินกำหนดอัตโนมัติจากรายได้${sourceLabel}`,
      timestamp: nowMs,
    });
    saveBankAccount(acc);
  }

  return {
    deducted: totalDeducted,
    netCoins: Math.max(0, cleanGross - totalDeducted),
    remainingDebt: getTotalActiveDebt(acc),
    account: acc,
  };
}

export function executeWireTransfer(params: {
  senderId: string;
  senderName: string;
  receiverId: string;
  receiverName: string;
  amount: number;
  feePct: number;
  memo?: string;
  nowMs?: number;
}):
  | {
      ok: true;
      amount: number;
      fee: number;
      totalDebit: number;
      senderAccount: BankAccount;
      receiverAccount: BankAccount;
    }
  | { ok: false; errorTh: string; errorEn: string } {
  const nowMs = params.nowMs ?? Date.now();
  const senderId = String(params.senderId || '').trim();
  const receiverId = String(params.receiverId || '').trim();
  const amount = Math.floor(params.amount);

  if (!senderId || !receiverId) {
    return { ok: false, errorTh: 'กรุณาเลือกผู้รับโอน', errorEn: 'Select a valid recipient' };
  }
  if (senderId === receiverId) {
    return { ok: false, errorTh: 'ไม่สามารถโอนเงินเข้าบัญชีตัวเองได้', errorEn: 'Cannot transfer to your own account' };
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, errorTh: 'จำนวนเงินโอนต้องมากกว่า 0', errorEn: 'Amount must be greater than 0' };
  }

  const fee = Math.max(1, Math.round(amount * (Math.max(0, params.feePct) / 100)));
  const totalDebit = amount + fee;
  const memoText = (params.memo || '').trim() || 'โอนเงินผ่านธนาคารสากล';

  // Record sender & receiver bank statements atomically
  const store = loadStore();
  const senderAcc = store.accounts[senderId]
    ? { ...loadBankAccount(senderId, nowMs) }
    : createEmptyBankAccount(senderId, nowMs);
  const receiverAcc = store.accounts[receiverId]
    ? { ...loadBankAccount(receiverId, nowMs) }
    : createEmptyBankAccount(receiverId, nowMs);

  const nextSender = pushStatement(senderAcc, {
    type: 'transfer_out',
    currency: 'coins',
    amount: -totalDebit,
    fee,
    counterparty: params.receiverName,
    memo: `${memoText} (ค่าธรรมเนียม ${fee.toLocaleString()})`,
    timestamp: nowMs,
  });
  const nextReceiver = pushStatement(receiverAcc, {
    type: 'transfer_in',
    currency: 'coins',
    amount,
    counterparty: params.senderName,
    memo: memoText,
    timestamp: nowMs,
  });

  store.accounts[senderId] = nextSender;
  store.accounts[receiverId] = nextReceiver;
  saveStore(store, senderId);

  // Credit recipient in registeredUsers directory + deliver mailbox coin transfer
  const storage = safeStorage();
  if (storage) {
    const list = loadRegisteredUsers();
    const idx = list.findIndex((u) => u.id === receiverId);
    if (idx >= 0) {
      const prev = list[idx];
      list[idx] = {
        ...prev,
        coins: typeof prev.coins === 'number' ? prev.coins + amount : amount,
        earnedCoins: (prev.earnedCoins || 0) + amount,
      };
    } else {
      list.push({
        id: receiverId,
        username: receiverId,
        displayName: params.receiverName || 'ชาวสวน',
        farmName: 'ฟาร์มสุขใจ',
        level: 1,
        role: 'player',
        coins: amount,
        earnedCoins: amount,
        lastSeenMs: nowMs,
      });
    }
    try {
      storage.setItem(REGISTERED_USERS_STORAGE_KEY, JSON.stringify(list.slice(-200)));
    } catch {
      // ignore quota errors
    }
    if (typeof window !== 'undefined') {
      try {
        window.dispatchEvent(new CustomEvent(REGISTERED_USERS_UPDATED_EVENT, { detail: { userId: receiverId } }));
      } catch {
        // ignore dispatch errors
      }
    }
  }

  sendLocalPersonalGift(receiverId, {
    fromName: `ธนาคารสากล (${params.senderName})`,
    title: `ได้รับเงินโอน +${amount.toLocaleString()} เหรียญ`,
    message: memoText,
    rewards: { coins: amount },
  });

  return {
    ok: true,
    amount,
    fee,
    totalDebit,
    senderAccount: nextSender,
    receiverAccount: nextReceiver,
  };
}

export function loadAllBankAccounts(): Record<string, BankAccount> {
  return loadStore().accounts;
}

export function adminSetPlayerCreditScore(userId: string, creditScore: number): BankAccount {
  const acc = loadBankAccount(userId);
  const next: BankAccount = { ...acc, creditScore: clampScore(creditScore) };
  return saveBankAccount(next);
}

export function adminForgivePlayerDebts(
  userId: string,
  nowMs: number = Date.now()
): { account: BankAccount; forgivenAmount: number } {
  let acc = loadBankAccount(userId, nowMs);
  const forgivenAmount = getTotalActiveDebt(acc);
  if (forgivenAmount <= 0) {
    return { account: acc, forgivenAmount: 0 };
  }
  const nextLoans = acc.loans.map((loan) =>
    loan.status !== 'paid' && loan.remainingDebt > 0
      ? { ...loan, remainingDebt: 0, status: 'paid' as BankLoanStatus }
      : loan
  );
  acc = { ...acc, loans: nextLoans };
  acc = pushStatement(acc, {
    type: 'loan_repay',
    currency: 'coins',
    amount: 0,
    counterparty: 'Admin GM',
    memo: `ล้างหนี้สินเชื่อโดยผู้ดูแลเกม (${forgivenAmount.toLocaleString()} เหรียญ)`,
    timestamp: nowMs,
  });
  return { account: saveBankAccount(acc), forgivenAmount };
}

export function subscribeGlobalBank(userId: string, onChange: (acc: BankAccount) => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const handleStorage = (e: StorageEvent) => {
    if (e.key === GLOBAL_BANK_STORAGE_KEY) {
      onChange(loadBankAccount(userId));
    }
  };
  const handleCustom = () => {
    onChange(loadBankAccount(userId));
  };
  window.addEventListener('storage', handleStorage);
  window.addEventListener(GLOBAL_BANK_UPDATED_EVENT, handleCustom);
  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(GLOBAL_BANK_UPDATED_EVENT, handleCustom);
  };
}
