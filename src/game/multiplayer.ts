import {
  ChatMessage,
  MarketListing,
  OnlinePlayer,
  ServerAnnouncement,
  getSessionToken,
} from './api';
import type { DirectMessageItem } from '../shared/phoneSystem';
import type { BanInfo } from '../shared/adminAuth';
import type { SaveState } from './types';

export interface AdminLiveSyncPayload {
  level?: number;
  exp?: number;
  coins?: number;
  diamonds?: number;
  barnCapacity?: number;
  siloCapacity?: number;
  lures?: number;
  vouchers?: number;
  inventory?: Record<string, number>;
  materials?: Record<string, number>;
  ores?: Record<string, number>;
  fertilizers?: Record<string, number>;
  storedDecor?: Record<string, number>;
}

export interface ActiveCallPayload {
  callId: string;
  callerId: string;
  callerName: string;
  callerPhone: string;
  callerAvatar: string;
  calleeId: string;
  calleeName: string;
  calleePhone: string;
  status: 'ringing' | 'active';
  heldByUserId: string | null;
  acceptedAtMs: number | null;
}

export interface MultiplayerCallbacks {
  onConnectionChange: (connected: boolean) => void;
  onInit: (payload: {
    selfUserId?: string;
    selfPhoneNumber?: string;
    onlineCount: number;
    players: OnlinePlayer[];
    chat: ChatMessage[];
    market: MarketListing[];
    announcement: ServerAnnouncement | null;
    pendingCoins: number;
    unreadMailboxCount?: number;
    dmUnreadByPeer?: Record<string, number>;
    dmLastByPeer?: Record<string, DirectMessageItem>;
    activeCall?: ActiveCallPayload | null;
  }) => void;
  onPresence: (players: OnlinePlayer[], onlineCount: number) => void;
  onChatMessage: (message: ChatMessage) => void;
  onChatDeleted: (msgId: string) => void;
  onChatError: (error: string) => void;
  onMarketUpdated: (market: MarketListing[]) => void;
  onAnnouncement: (announcement: ServerAnnouncement | null) => void;
  onNotification: (payload: {
    tone: 'ok' | 'warn' | 'gold';
    text: string;
    pendingCoins?: number;
    grantDiamonds?: number;
    grantLevel?: number | null;
    refreshFriends?: boolean;
    refreshMailbox?: boolean;
    unreadMailboxCount?: number;
    syncState?: AdminLiveSyncPayload;
    fullState?: SaveState;
  }) => void;
  onKicked: (reason: string, ban?: BanInfo) => void;
  onEconomyConfig?: (config: import('../shared/economyConfig').GlobalEconomyConfig) => void;
  // Real-time 1:1 DM
  onDmHistory?: (payload: { peerId: string; conversationId: string; messages: DirectMessageItem[] }) => void;
  onDmMessage?: (message: DirectMessageItem) => void;
  onDmRead?: (payload: { byUserId: string; peerId: string; conversationId: string; readAtMs: number }) => void;
  onDmTyping?: (payload: { fromUserId: string; isTyping: boolean }) => void;
  onDmError?: (error: string) => void;
  // Real-time Call Signaling + WebRTC Relay
  onCallIncoming?: (payload: { callId: string; callerId: string; callerName: string; callerPhone: string; callerAvatar: string }) => void;
  onCallRinging?: (payload: { callId: string; peerId: string; peerName: string; peerPhone: string; peerAvatar: string }) => void;
  onCallAccepted?: (payload: { callId: string; byUserId: string; acceptedAtMs: number }) => void;
  onCallHold?: (payload: { callId: string; held: boolean; heldByUserId: string | null; byUserId: string }) => void;
  onCallEnded?: (payload: { callId: string; reason: string; durationSec: number }) => void;
  onCallUnavailable?: (payload: { reason: string; message: string; targetId?: string; targetName?: string; targetPhone?: string }) => void;
  onRtcOffer?: (payload: { callId: string; fromUserId: string; sdp: RTCSessionDescriptionInit }) => void;
  onRtcAnswer?: (payload: { callId: string; fromUserId: string; sdp: RTCSessionDescriptionInit }) => void;
  onRtcIce?: (payload: { callId: string; fromUserId: string; candidate: RTCIceCandidateInit }) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private cb: MultiplayerCallbacks;
  private closedManually = false;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private attempt = 0;

  constructor(cb: MultiplayerCallbacks) {
    this.cb = cb;
  }

  public connect() {
    const token = getSessionToken();
    if (!token) return;
    this.closedManually = false;
    this.cleanupTimers();
    this.openSocket(token);
  }

  private openSocket(token: string) {
    if (this.closedManually) return;
    try {
      if (this.ws) {
        this.ws.onclose = null;
        this.ws.close();
      }
    } catch {
      // ignore
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.attempt = 0;
      ws.send(JSON.stringify({ type: 'auth', token }));
      this.pingTimer = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping' }));
        }
      }, 25_000);
    };

    ws.onmessage = (ev) => {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      const type = data.type;
      if (type === 'init') {
        this.cb.onConnectionChange(true);
        this.cb.onInit({
          selfUserId: typeof data.selfUserId === 'string' ? data.selfUserId : undefined,
          selfPhoneNumber: typeof data.selfPhoneNumber === 'string' ? data.selfPhoneNumber : undefined,
          onlineCount: Number(data.onlineCount) || 0,
          players: Array.isArray(data.players) ? (data.players as OnlinePlayer[]) : [],
          chat: Array.isArray(data.chat) ? (data.chat as ChatMessage[]) : [],
          market: Array.isArray(data.market) ? (data.market as MarketListing[]) : [],
          announcement: (data.announcement as ServerAnnouncement | null) || null,
          pendingCoins: Number(data.pendingCoins) || 0,
          unreadMailboxCount:
            typeof data.unreadMailboxCount === 'number' ? data.unreadMailboxCount : undefined,
          dmUnreadByPeer:
            data.dmUnreadByPeer && typeof data.dmUnreadByPeer === 'object'
              ? (data.dmUnreadByPeer as Record<string, number>)
              : undefined,
          dmLastByPeer:
            data.dmLastByPeer && typeof data.dmLastByPeer === 'object'
              ? (data.dmLastByPeer as Record<string, DirectMessageItem>)
              : undefined,
          activeCall: (data.activeCall as ActiveCallPayload | null) || null,
        });
      } else if (type === 'presence:snapshot') {
        this.cb.onPresence(
          Array.isArray(data.players) ? (data.players as OnlinePlayer[]) : [],
          Number(data.onlineCount) || 0
        );
      } else if (type === 'chat:message' && data.message) {
        this.cb.onChatMessage(data.message as ChatMessage);
      } else if (type === 'chat:deleted' && typeof data.msgId === 'string') {
        this.cb.onChatDeleted(data.msgId);
      } else if (type === 'chat:error' && typeof data.error === 'string') {
        this.cb.onChatError(data.error);
      } else if (type === 'market:updated' && Array.isArray(data.market)) {
        this.cb.onMarketUpdated(data.market as MarketListing[]);
      } else if (type === 'admin:announce') {
        this.cb.onAnnouncement((data.announcement as ServerAnnouncement | null) || null);
      } else if (type === 'notify:event' && typeof data.text === 'string') {
        const tone = data.tone === 'warn' || data.tone === 'gold' ? data.tone : 'ok';
        this.cb.onNotification({
          tone,
          text: data.text,
          pendingCoins: typeof data.pendingCoins === 'number' ? data.pendingCoins : undefined,
          grantDiamonds: typeof data.grantDiamonds === 'number' ? data.grantDiamonds : undefined,
          grantLevel: typeof data.grantLevel === 'number' ? data.grantLevel : null,
          refreshFriends: Boolean(data.refreshFriends),
          refreshMailbox: Boolean(data.refreshMailbox),
          unreadMailboxCount:
            typeof data.unreadMailboxCount === 'number' ? data.unreadMailboxCount : undefined,
          syncState:
            data.syncState && typeof data.syncState === 'object'
              ? (data.syncState as AdminLiveSyncPayload)
              : undefined,
          fullState:
            data.fullState && typeof data.fullState === 'object'
              ? (data.fullState as SaveState)
              : undefined,
        });
      } else if (type === 'economy:config' && data.config && typeof data.config === 'object') {
        this.cb.onEconomyConfig?.(
          data.config as import('../shared/economyConfig').GlobalEconomyConfig
        );
      } else if (type === 'dm:history' && typeof data.peerId === 'string') {
        this.cb.onDmHistory?.({
          peerId: data.peerId,
          conversationId: String(data.conversationId || ''),
          messages: Array.isArray(data.messages) ? (data.messages as DirectMessageItem[]) : [],
        });
      } else if (type === 'dm:message' && data.message) {
        this.cb.onDmMessage?.(data.message as DirectMessageItem);
      } else if (type === 'dm:read' && typeof data.byUserId === 'string') {
        this.cb.onDmRead?.({
          byUserId: data.byUserId,
          peerId: String(data.peerId || data.byUserId),
          conversationId: String(data.conversationId || ''),
          readAtMs: Number(data.readAtMs) || Date.now(),
        });
      } else if (type === 'dm:typing' && typeof data.fromUserId === 'string') {
        this.cb.onDmTyping?.({
          fromUserId: data.fromUserId,
          isTyping: Boolean(data.isTyping),
        });
      } else if (type === 'dm:error' && typeof data.error === 'string') {
        this.cb.onDmError?.(data.error);
      } else if (type === 'call:incoming' && typeof data.callId === 'string') {
        this.cb.onCallIncoming?.({
          callId: data.callId,
          callerId: String(data.callerId || ''),
          callerName: String(data.callerName || 'ผู้เล่น'),
          callerPhone: String(data.callerPhone || ''),
          callerAvatar: String(data.callerAvatar || '🧑‍🌾'),
        });
      } else if (type === 'call:ringing' && typeof data.callId === 'string') {
        this.cb.onCallRinging?.({
          callId: data.callId,
          peerId: String(data.peerId || ''),
          peerName: String(data.peerName || 'ผู้เล่น'),
          peerPhone: String(data.peerPhone || ''),
          peerAvatar: String(data.peerAvatar || '🧑‍🌾'),
        });
      } else if (type === 'call:accepted' && typeof data.callId === 'string') {
        this.cb.onCallAccepted?.({
          callId: data.callId,
          byUserId: String(data.byUserId || ''),
          acceptedAtMs: Number(data.acceptedAtMs) || Date.now(),
        });
      } else if (type === 'call:hold' && typeof data.callId === 'string') {
        this.cb.onCallHold?.({
          callId: data.callId,
          held: Boolean(data.held),
          heldByUserId: typeof data.heldByUserId === 'string' ? data.heldByUserId : null,
          byUserId: String(data.byUserId || ''),
        });
      } else if (type === 'call:ended' && typeof data.callId === 'string') {
        this.cb.onCallEnded?.({
          callId: data.callId,
          reason: String(data.reason || 'ended'),
          durationSec: Number(data.durationSec) || 0,
        });
      } else if (type === 'call:unavailable' && typeof data.message === 'string') {
        this.cb.onCallUnavailable?.({
          reason: String(data.reason || 'offline'),
          message: data.message,
          targetId: typeof data.targetId === 'string' ? data.targetId : undefined,
          targetName: typeof data.targetName === 'string' ? data.targetName : undefined,
          targetPhone: typeof data.targetPhone === 'string' ? data.targetPhone : undefined,
        });
      } else if (type === 'rtc:offer' && typeof data.callId === 'string' && data.sdp) {
        this.cb.onRtcOffer?.({
          callId: data.callId,
          fromUserId: String(data.fromUserId || ''),
          sdp: data.sdp as RTCSessionDescriptionInit,
        });
      } else if (type === 'rtc:answer' && typeof data.callId === 'string' && data.sdp) {
        this.cb.onRtcAnswer?.({
          callId: data.callId,
          fromUserId: String(data.fromUserId || ''),
          sdp: data.sdp as RTCSessionDescriptionInit,
        });
      } else if (type === 'rtc:ice' && typeof data.callId === 'string' && data.candidate) {
        this.cb.onRtcIce?.({
          callId: data.callId,
          fromUserId: String(data.fromUserId || ''),
          candidate: data.candidate as RTCIceCandidateInit,
        });
      } else if (type === 'auth:error') {
        const banObj =
          data.code === 'ACCOUNT_SUSPENDED' && data.ban && typeof data.ban === 'object'
            ? (data.ban as BanInfo)
            : undefined;
        if (banObj?.isBanned) {
          this.closedManually = true;
          this.cb.onConnectionChange(false);
          this.cb.onKicked(
            typeof data.error === 'string' ? data.error : 'บัญชีนี้ถูกระงับโดยผู้ดูแลระบบ',
            banObj
          );
        }
      } else if (type === 'system:kicked') {
        this.closedManually = true;
        this.cb.onConnectionChange(false);
        const banObj =
          data.suspended && data.ban && typeof data.ban === 'object'
            ? (data.ban as BanInfo)
            : undefined;
        this.cb.onKicked(
          typeof data.reason === 'string' ? data.reason : 'ถูกตัดการเชื่อมต่อ',
          banObj
        );
      }
    };

    ws.onclose = () => {
      this.cleanupTimers();
      this.cb.onConnectionChange(false);
      if (this.closedManually) return;
      const latestToken = getSessionToken();
      if (!latestToken) return;
      const delay = Math.min(12_000, 1200 * Math.pow(1.6, this.attempt));
      this.attempt += 1;
      this.reconnectTimer = window.setTimeout(() => this.openSocket(latestToken), delay);
    };

    ws.onerror = () => {
      // close handler will handle retry
    };
  }

  public sendChat(text: string, sticker?: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'chat:send', text, sticker }));
    }
  }

  public joinRoom(room: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'room:join', room }));
    }
  }

  public sendMove(x: number, z: number) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'presence:move', x, z }));
    }
  }

  public isOpen(): boolean {
    return Boolean(this.ws && this.ws.readyState === WebSocket.OPEN);
  }

  private sendRaw(payload: Record<string, unknown>): boolean {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  // --- 1:1 DM Senders ---
  public requestDmHistory(peerId: string): boolean {
    return this.sendRaw({ type: 'dm:history', peerId });
  }

  public sendDm(payload: {
    toUserId: string;
    text: string;
    clientMsgId: string;
    stickerId?: string;
    invite?: { type: 'visit_farm' | 'buy_stand'; farmName: string; level: number };
  }): boolean {
    return this.sendRaw({ type: 'dm:send', ...payload });
  }

  public markDmRead(peerId: string): boolean {
    return this.sendRaw({ type: 'dm:read', peerId });
  }

  public sendDmTyping(toUserId: string, isTyping: boolean): boolean {
    return this.sendRaw({ type: 'dm:typing', toUserId, isTyping });
  }

  // --- Call Signaling & WebRTC Relay Senders ---
  public sendCallInvite(payload: { toUserId?: string; dialNumber?: string }): boolean {
    return this.sendRaw({ type: 'call:invite', ...payload });
  }

  public sendCallAccept(callId: string): boolean {
    return this.sendRaw({ type: 'call:accept', callId });
  }

  public sendCallReject(callId: string): boolean {
    return this.sendRaw({ type: 'call:reject', callId });
  }

  public sendCallHold(callId: string, held: boolean): boolean {
    return this.sendRaw({ type: 'call:hold', callId, held });
  }

  public sendCallEnd(callId: string): boolean {
    return this.sendRaw({ type: 'call:end', callId });
  }

  public sendRtcOffer(callId: string, sdp: RTCSessionDescriptionInit): boolean {
    return this.sendRaw({ type: 'rtc:offer', callId, sdp });
  }

  public sendRtcAnswer(callId: string, sdp: RTCSessionDescriptionInit): boolean {
    return this.sendRaw({ type: 'rtc:answer', callId, sdp });
  }

  public sendRtcIce(callId: string, candidate: RTCIceCandidateInit): boolean {
    return this.sendRaw({ type: 'rtc:ice', callId, candidate });
  }

  private cleanupTimers() {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  public disconnect() {
    this.closedManually = true;
    this.cleanupTimers();
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.cb.onConnectionChange(false);
  }
}
