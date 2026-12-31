export const ACTIVE_CALLS_STORAGE_KEY = 'farmGame_activeCalls_v1';
export const CALL_SIGNAL_UPDATED_EVENT = 'sunnyvale:call-updated';

// Stale ringing invites expire automatically after 60s
const RINGING_TTL_MS = 60 * 1000;
// Finished calls are pruned after 2 minutes
const ENDED_TTL_MS = 2 * 60 * 1000;

export type SharedCallStatus = 'ringing' | 'active' | 'held' | 'ended';

export interface SharedCallRecord {
  callId: string;
  callerId: string;
  callerName: string;
  callerAvatar: string;
  callerRole: string;
  calleeId: string;
  calleeName: string;
  calleeAvatar: string;
  calleeRole: string;
  status: SharedCallStatus;
  createdAtMs: number;
  acceptedAtMs: number | null;
  accumulatedSec: number; // saved elapsed seconds while paused on hold
  activeSinceMs: number | null; // timestamp when call last entered 'active'
  updatedAtMs: number;
  endedBy?: string;
}

function safeStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function emitCallUpdated(callId?: string) {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(CALL_SIGNAL_UPDATED_EVENT, { detail: { callId } }));
  } catch {
    // ignore dispatch errors
  }
}

export function loadSharedCalls(nowMs: number = Date.now()): SharedCallRecord[] {
  const storage = safeStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(ACTIVE_CALLS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is SharedCallRecord => {
      if (!item || typeof item !== 'object') return false;
      const c = item as SharedCallRecord;
      if (!c.callId || !c.callerId || !c.calleeId) return false;
      if (c.status === 'ringing' && nowMs - (c.createdAtMs || 0) > RINGING_TTL_MS) return false;
      if (c.status === 'ended' && nowMs - (c.updatedAtMs || 0) > ENDED_TTL_MS) return false;
      return true;
    });
  } catch {
    return [];
  }
}

function saveSharedCalls(calls: SharedCallRecord[], callId?: string) {
  const storage = safeStorage();
  if (!storage) return;
  try {
    storage.setItem(ACTIVE_CALLS_STORAGE_KEY, JSON.stringify(calls.slice(-30)));
  } catch {
    // ignore quota errors
  }
  emitCallUpdated(callId);
}

export function computeLiveCallDurationSec(call: SharedCallRecord, nowMs: number = Date.now()): number {
  const base = Math.max(0, Math.floor(call.accumulatedSec || 0));
  if (call.status !== 'active' || !call.activeSinceMs) return base;
  const extra = Math.max(0, Math.floor((nowMs - call.activeSinceMs) / 1000));
  return base + extra;
}

export function initiateSharedCall(params: {
  callerId: string;
  callerName: string;
  callerAvatar: string;
  callerRole?: string;
  calleeId: string;
  calleeName: string;
  calleeAvatar: string;
  calleeRole?: string;
  isNpcOrLocalDemo?: boolean;
  nowMs?: number;
}): SharedCallRecord {
  const nowMs = params.nowMs ?? Date.now();
  const callId = `call_${nowMs}_${Math.random().toString(36).slice(2, 7)}`;
  const isInstantConnect = Boolean(params.isNpcOrLocalDemo);

  const record: SharedCallRecord = {
    callId,
    callerId: params.callerId,
    callerName: params.callerName,
    callerAvatar: params.callerAvatar || '🧑‍🌾',
    callerRole: params.callerRole || 'ชาวสวน',
    calleeId: params.calleeId,
    calleeName: params.calleeName,
    calleeAvatar: params.calleeAvatar || '🌻',
    calleeRole: params.calleeRole || 'เพื่อน',
    status: isInstantConnect ? 'active' : 'ringing',
    createdAtMs: nowMs,
    acceptedAtMs: isInstantConnect ? nowMs : null,
    accumulatedSec: 0,
    activeSinceMs: isInstantConnect ? nowMs : null,
    updatedAtMs: nowMs,
  };

  // End any previous open calls involving caller
  const existing = loadSharedCalls(nowMs).map((c) => {
    if (
      (c.callerId === params.callerId || c.calleeId === params.callerId) &&
      c.status !== 'ended'
    ) {
      return {
        ...c,
        status: 'ended' as SharedCallStatus,
        activeSinceMs: null,
        updatedAtMs: nowMs,
        endedBy: params.callerId,
      };
    }
    return c;
  });

  saveSharedCalls([...existing, record], callId);
  return record;
}

export function acceptSharedCall(callId: string, nowMs: number = Date.now()): SharedCallRecord | null {
  const calls = loadSharedCalls(nowMs);
  let updated: SharedCallRecord | null = null;
  const next = calls.map((c) => {
    if (c.callId !== callId || c.status === 'ended') return c;
    updated = {
      ...c,
      status: 'active',
      acceptedAtMs: c.acceptedAtMs ?? nowMs,
      activeSinceMs: nowMs,
      updatedAtMs: nowMs,
    };
    return updated;
  });
  if (updated) saveSharedCalls(next, callId);
  return updated;
}

export function toggleHoldSharedCall(callId: string, nowMs: number = Date.now()): SharedCallRecord | null {
  const calls = loadSharedCalls(nowMs);
  let updated: SharedCallRecord | null = null;
  const next = calls.map((c) => {
    if (c.callId !== callId || c.status === 'ended') return c;
    if (c.status === 'active') {
      const elapsed = computeLiveCallDurationSec(c, nowMs);
      updated = {
        ...c,
        status: 'held',
        accumulatedSec: elapsed,
        activeSinceMs: null,
        updatedAtMs: nowMs,
      };
      return updated;
    }
    // Resume from held (or accept-to-hold cleanly if ringing)
    if (c.status === 'held') {
      updated = {
        ...c,
        status: 'active',
        activeSinceMs: nowMs,
        updatedAtMs: nowMs,
      };
      return updated;
    }
    if (c.status === 'ringing') {
      updated = {
        ...c,
        status: 'held',
        acceptedAtMs: nowMs,
        accumulatedSec: 0,
        activeSinceMs: null,
        updatedAtMs: nowMs,
      };
      return updated;
    }
    return c;
  });
  if (updated) saveSharedCalls(next, callId);
  return updated;
}

export function endSharedCall(
  callId: string,
  endedBy: string,
  nowMs: number = Date.now()
): SharedCallRecord | null {
  const calls = loadSharedCalls(nowMs);
  let updated: SharedCallRecord | null = null;
  const next = calls.map((c) => {
    if (c.callId !== callId) return c;
    const elapsed = computeLiveCallDurationSec(c, nowMs);
    updated = {
      ...c,
      status: 'ended',
      accumulatedSec: elapsed,
      activeSinceMs: null,
      updatedAtMs: nowMs,
      endedBy,
    };
    return updated;
  });
  if (updated) saveSharedCalls(next, callId);
  return updated;
}

/**
 * Returns the most recent active, held, or ringing call involving `userId`.
 */
export function getActiveCallForUser(
  userId: string,
  nowMs: number = Date.now()
): SharedCallRecord | null {
  const cleanId = String(userId || '').trim();
  if (!cleanId) return null;
  const relevant = loadSharedCalls(nowMs).filter(
    (c) => (c.callerId === cleanId || c.calleeId === cleanId) && c.status !== 'ended'
  );
  if (relevant.length === 0) return null;
  relevant.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  return relevant[0];
}

export function subscribeCallSignals(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key === ACTIVE_CALLS_STORAGE_KEY) {
      onChange();
    }
  };
  const onEvt = () => onChange();
  window.addEventListener('storage', onStorage);
  window.addEventListener(CALL_SIGNAL_UPDATED_EVENT, onEvt);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(CALL_SIGNAL_UPDATED_EVENT, onEvt);
  };
}
