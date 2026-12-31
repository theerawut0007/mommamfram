// Real WebRTC Voice Call Manager (keeps live audio & peer connection alive when phone is folded/minimized!)

export type VoiceLinkState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'no_mic'
  | 'ai_voice';

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

export interface VoiceCallSignalSender {
  sendRtcOffer: (callId: string, toUserId: string, sdp: RTCSessionDescriptionInit) => void;
  sendRtcAnswer: (callId: string, toUserId: string, sdp: RTCSessionDescriptionInit) => void;
  sendRtcIce: (callId: string, toUserId: string, candidate: RTCIceCandidateInit) => void;
}

export class VoiceCallManager {
  private pc: RTCPeerConnection | null = null;
  private localStream: MediaStream | null = null;
  private remoteAudio: HTMLAudioElement | null = null;
  private pendingCandidates: RTCIceCandidateInit[] = [];
  private activeCallId: string | null = null;
  private peerUserId: string | null = null;
  private muted = false;
  private held = false;
  private speaker = true;
  private onLinkState: (state: VoiceLinkState) => void;
  private onError?: (msg: string, err?: unknown) => void;

  constructor(onLinkState: (state: VoiceLinkState) => void, onError?: (msg: string, err?: unknown) => void) {
    this.onLinkState = onLinkState;
    this.onError = onError;
  }

  private ensureAudioEl(): HTMLAudioElement | null {
    if (typeof document === 'undefined') return null;
    if (!this.remoteAudio) {
      const audio = document.createElement('audio');
      audio.autoplay = true;
      audio.setAttribute('playsinline', 'true');
      audio.style.display = 'none';
      document.body.appendChild(audio);
      this.remoteAudio = audio;
    }
    this.remoteAudio.volume = this.speaker ? 1.0 : 0.45;
    this.remoteAudio.muted = this.held;
    return this.remoteAudio;
  }

  private async ensureLocalStream(): Promise<MediaStream | null> {
    if (this.localStream) return this.localStream;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return null;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      this.localStream = stream;
      this.applyTrackFlags();
      return stream;
    } catch {
      return null;
    }
  }

  private applyTrackFlags() {
    if (this.localStream) {
      const enabled = !this.muted && !this.held;
      for (const track of this.localStream.getAudioTracks()) {
        track.enabled = enabled;
      }
    }
    if (this.remoteAudio) {
      this.remoteAudio.muted = this.held;
      this.remoteAudio.volume = this.speaker ? 1.0 : 0.45;
    }
  }

  private createPeerConnection(
    callId: string,
    peerUserId: string,
    sender: VoiceCallSignalSender
  ): RTCPeerConnection {
    if (this.pc) {
      try {
        this.pc.close();
      } catch {
        // ignore
      }
    }
    this.activeCallId = callId;
    this.peerUserId = peerUserId;
    this.pendingCandidates = [];

    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    this.pc = pc;

    pc.onicecandidate = (ev) => {
      if (ev.candidate && this.activeCallId === callId) {
        sender.sendRtcIce(callId, peerUserId, ev.candidate.toJSON());
      }
    };

    pc.ontrack = (ev) => {
      const audioEl = this.ensureAudioEl();
      if (!audioEl) return;
      const [remoteStream] = ev.streams;
      if (remoteStream && audioEl.srcObject !== remoteStream) {
        audioEl.srcObject = remoteStream;
        this.applyTrackFlags();
        void audioEl.play().catch((err) => {
          this.onError?.('Remote audio playback blocked', err);
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (this.pc !== pc) return;
      const st = pc.connectionState;
      if (st === 'connected') {
        this.onLinkState(this.localStream ? 'connected' : 'no_mic');
      } else if (st === 'connecting' || st === 'new') {
        this.onLinkState('connecting');
      } else if (st === 'disconnected') {
        this.onLinkState('reconnecting');
      }
    };

    return pc;
  }

  private async flushPendingCandidates(pc: RTCPeerConnection) {
    while (this.pendingCandidates.length > 0) {
      const cand = this.pendingCandidates.shift();
      if (!cand) break;
      try {
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // ignore stale ICE candidate
      }
    }
  }

  /**
   * Caller starts WebRTC negotiation after callee accepts.
   */
  public async startAsCaller(
    callId: string,
    peerUserId: string,
    sender: VoiceCallSignalSender
  ): Promise<void> {
    if (typeof RTCPeerConnection === 'undefined') {
      this.onLinkState('no_mic');
      return;
    }
    this.onLinkState('connecting');
    const pc = this.createPeerConnection(callId, peerUserId, sender);
    const stream = await this.ensureLocalStream();
    if (stream && this.pc === pc) {
      for (const track of stream.getTracks()) {
        pc.addTrack(track, stream);
      }
      this.applyTrackFlags();
    } else {
      // Allow receiving remote voice even without local microphone
      try {
        pc.addTransceiver('audio', { direction: 'recvonly' });
      } catch {
        // ignore
      }
      this.onLinkState('no_mic');
    }
    try {
      const offer = await pc.createOffer({ offerToReceiveAudio: true });
      await pc.setLocalDescription(offer);
      if (this.pc === pc && this.activeCallId === callId) {
        sender.sendRtcOffer(callId, peerUserId, offer);
      }
    } catch (err) {
      this.onError?.('Failed to create WebRTC offer', err);
      this.onLinkState('reconnecting');
    }
  }

  /**
   * Callee prepares audio when accepting a call.
   */
  public async prepareAsCallee(
    callId: string,
    peerUserId: string,
    sender: VoiceCallSignalSender
  ): Promise<void> {
    if (typeof RTCPeerConnection === 'undefined') {
      this.onLinkState('no_mic');
      return;
    }
    this.onLinkState('connecting');
    const pc = this.createPeerConnection(callId, peerUserId, sender);
    const stream = await this.ensureLocalStream();
    if (stream && this.pc === pc) {
      for (const track of stream.getTracks()) {
        pc.addTrack(track, stream);
      }
      this.applyTrackFlags();
    } else {
      this.onLinkState('no_mic');
    }
  }

  public async handleOffer(
    callId: string,
    fromUserId: string,
    sdp: RTCSessionDescriptionInit,
    sender: VoiceCallSignalSender
  ): Promise<void> {
    if (typeof RTCPeerConnection === 'undefined') return;
    let pc = this.pc;
    if (!pc || this.activeCallId !== callId) {
      pc = this.createPeerConnection(callId, fromUserId, sender);
      const stream = await this.ensureLocalStream();
      if (stream && this.pc === pc) {
        for (const track of stream.getTracks()) {
          pc.addTrack(track, stream);
        }
      }
    }
    try {
      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      await this.flushPendingCandidates(pc);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      if (this.pc === pc && this.activeCallId === callId) {
        sender.sendRtcAnswer(callId, fromUserId, answer);
      }
    } catch {
      this.onLinkState('reconnecting');
    }
  }

  public async handleAnswer(callId: string, sdp: RTCSessionDescriptionInit): Promise<void> {
    if (!this.pc || this.activeCallId !== callId) return;
    try {
      if (this.pc.signalingState === 'have-local-offer') {
        await this.pc.setRemoteDescription(new RTCSessionDescription(sdp));
        await this.flushPendingCandidates(this.pc);
      }
    } catch {
      // ignore out-of-order answer
    }
  }

  public async handleIce(callId: string, candidate: RTCIceCandidateInit): Promise<void> {
    if (!this.pc || this.activeCallId !== callId) return;
    if (!this.pc.remoteDescription) {
      this.pendingCandidates.push(candidate);
      return;
    }
    try {
      await this.pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch {
      // ignore stale ICE candidate
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    this.applyTrackFlags();
  }

  public setHeld(held: boolean) {
    this.held = held;
    this.applyTrackFlags();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        if (held && window.speechSynthesis.speaking) {
          window.speechSynthesis.pause();
        } else if (!held && window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
      } catch {
        if (held) this.stopAiSpeech();
      }
    }
  }

  public setSpeaker(speaker: boolean) {
    this.speaker = speaker;
    this.applyTrackFlags();
  }

  public speakAiGreeting(text: string, lang: 'th' | 'en') {
    this.onLinkState('ai_voice');
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (this.held) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang === 'en' ? 'en-US' : 'th-TH';
      utter.rate = 1.0;
      utter.pitch = 0.92;
      utter.volume = this.speaker ? 0.9 : 0.4;
      window.speechSynthesis.speak(utter);
    } catch {
      // speechSynthesis optional on restricted browsers
    }
  }

  public stopAiSpeech() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }

  public getCallId(): string | null {
    return this.activeCallId;
  }

  public getPeerUserId(): string | null {
    return this.peerUserId;
  }

  public cleanup() {
    this.stopAiSpeech();
    this.activeCallId = null;
    this.peerUserId = null;
    this.pendingCandidates = [];
    this.held = false;
    this.muted = false;
    if (this.pc) {
      try {
        this.pc.ontrack = null;
        this.pc.onicecandidate = null;
        this.pc.onconnectionstatechange = null;
        this.pc.close();
      } catch {
        // ignore
      }
      this.pc = null;
    }
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      this.localStream = null;
    }
    if (this.remoteAudio) {
      this.remoteAudio.srcObject = null;
    }
    this.onLinkState('idle');
  }

  public destroy() {
    this.cleanup();
    if (this.remoteAudio?.parentNode) {
      this.remoteAudio.parentNode.removeChild(this.remoteAudio);
    }
    this.remoteAudio = null;
  }
}
