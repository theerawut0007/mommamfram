// Procedural Web Audio API Mixer — แยกช่อง Music / SFX / Ambient (ไม่ต้องโหลดไฟล์เสียงภายนอก)
import { DayPhase, WeatherKind } from '../shared/worldClock';

export type FarmAnimalSoundKind =
  | 'chicken'
  | 'cow'
  | 'pig'
  | 'sheep'
  | 'turkey'
  | 'fish'
  | 'dog'
  | 'shiba'
  | 'cat'
  | 'persian';

class FarmAudio {
  private ctx: AudioContext | null = null;
  private masterMuted = false;
  private sfxMuted = false;
  private ambientEnabled = true;
  private musicOn = false;
  private unlocked = false;

  private musicTimer: number | null = null;
  private musicStep = 0;

  private ambientTimer: number | null = null;
  private rainNode: AudioNode | null = null;
  private rainGain: GainNode | null = null;
  private currentWeather: WeatherKind = 'spring';
  private currentPhase: DayPhase = 'morning';
  private comboStep = 0;
  private lastComboAtMs = 0;
  private readonly comboWindowMs = 1200;

  // Unlock AudioContext on first user gesture (required by iOS Safari)
  unlock() {
    if (this.unlocked && this.ctx && this.ctx.state === 'running') return;
    if (typeof window === 'undefined') return;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      // Play 1-sample silent buffer to fully unlock iOS WebKit audio hardware
      const buf = this.ctx.createBuffer(1, 1, 22050);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.ctx.destination);
      src.start(0);
      this.unlocked = true;
    } catch {
      // Ignore unlock failures in restricted environments
    }
  }

  setMuted(m: boolean) {
    this.masterMuted = m;
    this.syncAmbientState();
  }

  isMuted(): boolean {
    return this.masterMuted;
  }

  setSfxMuted(m: boolean) {
    this.sfxMuted = m;
  }

  isSfxMuted(): boolean {
    return this.sfxMuted;
  }

  setAmbientEnabled(enabled: boolean) {
    this.ambientEnabled = enabled;
    this.syncAmbientState();
  }

  isAmbientEnabled(): boolean {
    return this.ambientEnabled;
  }

  setEnvironment(weather: WeatherKind, phase: DayPhase) {
    this.currentWeather = weather;
    this.currentPhase = phase;
    this.syncAmbientState();
  }

  private ensureContext(): AudioContext | null {
    if (this.masterMuted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0,
    channel: 'sfx' | 'music' | 'ambient' = 'sfx'
  ) {
    if (channel === 'sfx' && this.sfxMuted) return;
    if (channel === 'ambient' && !this.ambientEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freq), now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.02, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private formantTone(opts: {
    startFreq: number;
    midFreq?: number;
    endFreq: number;
    duration: number;
    type?: OscillatorType;
    filterFreq: number;
    filterEndFreq?: number;
    filterQ?: number;
    volume: number;
    delay?: number;
    vibratoHz?: number;
    vibratoDepth?: number;
    tremoloHz?: number;
    tremoloDepth?: number;
  }) {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + (opts.delay || 0);
    const dur = opts.duration;

    const osc = ctx.createOscillator();
    osc.type = opts.type || 'sawtooth';
    osc.frequency.setValueAtTime(Math.max(30, opts.startFreq), now);
    if (opts.midFreq !== undefined) {
      osc.frequency.linearRampToValueAtTime(Math.max(30, opts.midFreq), now + dur * 0.4);
    }
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, opts.endFreq), now + dur);

    if (opts.vibratoHz && opts.vibratoDepth) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(opts.vibratoHz, now);
      lfoGain.gain.setValueAtTime(opts.vibratoDepth, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(now);
      lfo.stop(now + dur + 0.04);
    }

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(opts.filterFreq, now);
    if (opts.filterEndFreq !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(80, opts.filterEndFreq), now + dur);
    }
    filter.Q.setValueAtTime(opts.filterQ ?? 2.6, now);

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(opts.volume, now + Math.min(0.035, dur * 0.16));
    amp.gain.setValueAtTime(opts.volume * 0.9, now + dur * 0.65);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    if (opts.tremoloHz && opts.tremoloDepth) {
      const trem = ctx.createOscillator();
      const tremGain = ctx.createGain();
      trem.frequency.setValueAtTime(opts.tremoloHz, now);
      tremGain.gain.setValueAtTime(opts.tremoloDepth * opts.volume, now);
      trem.connect(tremGain);
      tremGain.connect(amp.gain);
      trem.start(now);
      trem.stop(now + dur + 0.04);
    }

    osc.connect(filter);
    filter.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.04);
  }

  private noiseBurst(opts: {
    duration: number;
    filterType?: BiquadFilterType;
    filterFreq: number;
    filterEndFreq?: number;
    filterQ?: number;
    volume: number;
    delay?: number;
  }) {
    if (this.sfxMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + (opts.delay || 0);
    const dur = opts.duration;
    const sampleCount = Math.max(128, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType || 'bandpass';
    filter.frequency.setValueAtTime(opts.filterFreq, now);
    if (opts.filterEndFreq !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(80, opts.filterEndFreq), now + dur);
    }
    filter.Q.setValueAtTime(opts.filterQ ?? 1.8, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(opts.volume, now + Math.min(0.015, dur * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.03);
  }

  // ---------- SFX ----------

  playPlant() {
    const pitch = 1 + (Math.random() - 0.5) * 0.14;
    this.tone(190 * pitch, 110 * pitch, 0.09, 'triangle', 0.09);
    this.tone(360 * pitch, 480 * pitch, 0.07, 'sine', 0.04, 0.03);
  }

  playHarvest() {
    const pitch = 1 + (Math.random() - 0.5) * 0.12;
    this.tone(420 * pitch, 760 * pitch, 0.11, 'sine', 0.085);
    this.tone(660 * pitch, 980 * pitch, 0.1, 'triangle', 0.045, 0.04);
  }

  resetCombo() {
    this.comboStep = 0;
    this.lastComboAtMs = 0;
  }

  playComboHarvest(kind: 'crop' | 'animal' | 'plant' | 'machine' = 'crop'): number {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastComboAtMs > this.comboWindowMs) {
      this.comboStep = 0;
    }
    const step = this.comboStep;
    this.comboStep = Math.min(step + 1, 7);
    this.lastComboAtMs = now;

    // Warm pentatonic ascending sequence (C5 -> E6)
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    const base = scale[Math.min(step, scale.length - 1)];

    if (kind === 'plant') {
      const f = base * 0.5;
      this.tone(f * 0.92, f * 1.15, 0.085, 'triangle', 0.08);
      this.tone(f * 1.5, f * 1.62, 0.06, 'sine', 0.032, 0.025);
      return step + 1;
    }

    // Bright rising pop/chime for harvesting & collecting
    const startMult = kind === 'machine' ? 1.05 : 0.85;
    this.tone(base * startMult, base * 1.12, 0.11, 'sine', 0.075);
    this.tone(base * 1.25, base * 1.32, 0.095, 'triangle', 0.042, 0.038);
    if (step >= 3) {
      this.tone(base * 1.5, base * 1.52, 0.12, 'sine', 0.035, 0.07);
    }
    return step + 1;
  }

  playMasteryStarUp() {
    const notes = [587.33, 739.99, 880.0, 1174.66];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.01, 0.2, 'triangle', 0.075, i * 0.075);
    });
  }

  playMutationChime(tier: 2 | 3 | 4) {
    const base = tier === 4 ? 659.25 : tier === 3 ? 587.33 : 523.25;
    this.tone(base, base * 1.01, 0.16, 'triangle', 0.08, 0);
    this.tone(base * 1.25, base * 1.26, 0.18, 'sine', 0.075, 0.07);
    this.tone(base * 1.5, base * 1.52, 0.25, 'sine', 0.07, 0.14);
  }

  playPlace() {
    this.tone(150, 95, 0.08, 'triangle', 0.11);
    this.tone(310, 220, 0.05, 'sine', 0.05, 0.02);
  }

  playCoin() {
    this.tone(988, 988, 0.09, 'sine', 0.07, 0);
    this.tone(1319, 1319, 0.18, 'sine', 0.075, 0.07);
  }

  playDropChime() {
    // Sparkling chime for Barn/Silo upgrade material drops
    this.tone(1046.5, 1046.5, 0.12, 'sine', 0.07, 0);
    this.tone(1318.5, 1318.5, 0.14, 'triangle', 0.065, 0.06);
    this.tone(1568, 1568, 0.22, 'sine', 0.075, 0.12);
    this.tone(2093, 2093, 0.28, 'sine', 0.04, 0.18);
  }

  playRewardFanfare() {
    const notes = [659.25, 783.99, 987.77, 1318.5];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.01, 0.18, 'triangle', 0.065, i * 0.055);
    });
  }

  playFeed() {
    const pitch = 1 + (Math.random() - 0.5) * 0.15;
    this.tone(260 * pitch, 420 * pitch, 0.08, 'sine', 0.06);
    this.tone(320 * pitch, 520 * pitch, 0.08, 'triangle', 0.05, 0.06);
  }

  playProduce() {
    this.tone(340, 440, 0.1, 'triangle', 0.065);
    this.tone(440, 560, 0.12, 'sine', 0.06, 0.07);
  }

  playTruck() {
    // เสียงเครื่องยนต์ + แตรรถบรรทุกส่งออเดอร์
    this.tone(95, 135, 0.28, 'sawtooth', 0.03, 0);
    this.tone(135, 195, 0.42, 'sawtooth', 0.024, 0.2);
    this.tone(520, 520, 0.09, 'triangle', 0.055, 0.05);
    this.tone(520, 520, 0.14, 'triangle', 0.055, 0.18);
  }

  playError() {
    this.tone(210, 140, 0.12, 'sawtooth', 0.038);
  }

  playLevelUp() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.02, 0.22, 'triangle', 0.08, i * 0.085);
    });
  }

  playClick() {
    this.tone(540, 420, 0.045, 'sine', 0.04);
  }

  playRingtone() {
    const notes = [659, 784, 988, 784];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.005, 0.14, 'sine', 0.055, i * 0.12);
    });
  }

  playMessagePop() {
    this.tone(620, 920, 0.06, 'sine', 0.045, 0);
  }

  playCallEnd() {
    this.tone(420, 260, 0.16, 'triangle', 0.05, 0);
  }

  playScythe() {
    const pitch = 1 + (Math.random() - 0.5) * 0.12;
    this.tone(820 * pitch, 340 * pitch, 0.08, 'triangle', 0.045);
  }

  playAnimal(kind: FarmAnimalSoundKind) {
    const jitter = 0.94 + Math.random() * 0.12;
    if (kind === 'chicken') {
      // เสียงไก่ร้อง "กระต๊าก ก๊อกๆ" เป็นจังหวะ 3 ครั้ง
      this.formantTone({
        startFreq: 640 * jitter,
        midFreq: 980 * jitter,
        endFreq: 520 * jitter,
        duration: 0.09,
        type: 'triangle',
        filterFreq: 1350,
        filterQ: 3.2,
        volume: 0.12,
        delay: 0,
      });
      this.formantTone({
        startFreq: 720 * jitter,
        midFreq: 1120 * jitter,
        endFreq: 590 * jitter,
        duration: 0.085,
        type: 'triangle',
        filterFreq: 1450,
        filterQ: 3.2,
        volume: 0.11,
        delay: 0.11,
      });
      this.formantTone({
        startFreq: 690 * jitter,
        midFreq: 1240 * jitter,
        endFreq: 780 * jitter,
        duration: 0.15,
        type: 'sawtooth',
        filterFreq: 1650,
        filterEndFreq: 1100,
        filterQ: 2.8,
        volume: 0.085,
        delay: 0.22,
      });
    } else if (kind === 'cow') {
      // เสียงวัวร้อง "มออออ~" ทุ้มกังวานพร้อมฟอร์มแมนต์
      this.formantTone({
        startFreq: 132 * jitter,
        midFreq: 162 * jitter,
        endFreq: 118 * jitter,
        duration: 0.68,
        type: 'sawtooth',
        filterFreq: 360,
        filterEndFreq: 520,
        filterQ: 2.5,
        volume: 0.16,
        vibratoHz: 4.5,
        vibratoDepth: 4,
      });
      this.formantTone({
        startFreq: 264 * jitter,
        midFreq: 320 * jitter,
        endFreq: 235 * jitter,
        duration: 0.56,
        type: 'triangle',
        filterFreq: 620,
        filterEndFreq: 420,
        filterQ: 2.2,
        volume: 0.065,
        delay: 0.04,
      });
    } else if (kind === 'pig') {
      // เสียงหมูร้อง "อู๊ดๆ" พร้อมเสียงฟุดฟิดจมูก
      this.formantTone({
        startFreq: 240 * jitter,
        midFreq: 420 * jitter,
        endFreq: 205 * jitter,
        duration: 0.14,
        type: 'sawtooth',
        filterFreq: 680,
        filterEndFreq: 460,
        filterQ: 3.1,
        volume: 0.13,
      });
      this.noiseBurst({
        duration: 0.075,
        filterFreq: 950,
        filterEndFreq: 520,
        volume: 0.06,
        delay: 0.02,
      });
      this.formantTone({
        startFreq: 290 * jitter,
        midFreq: 470 * jitter,
        endFreq: 230 * jitter,
        duration: 0.16,
        type: 'sawtooth',
        filterFreq: 760,
        filterEndFreq: 480,
        filterQ: 3.1,
        volume: 0.12,
        delay: 0.17,
      });
      this.noiseBurst({
        duration: 0.08,
        filterFreq: 1050,
        filterEndFreq: 580,
        volume: 0.055,
        delay: 0.19,
      });
    } else if (kind === 'sheep') {
      // เสียงแกะร้อง "แบ๊ะ-เอะ-เอะ~" สั่นเครือ
      this.formantTone({
        startFreq: 310 * jitter,
        midFreq: 375 * jitter,
        endFreq: 295 * jitter,
        duration: 0.52,
        type: 'sawtooth',
        filterFreq: 920,
        filterEndFreq: 760,
        filterQ: 2.9,
        volume: 0.12,
        vibratoHz: 9.5,
        vibratoDepth: 14,
        tremoloHz: 8.5,
        tremoloDepth: 0.45,
      });
    } else if (kind === 'turkey') {
      // เสียงไก่งวง "ก๊อบเบิล ก๊อบเบิล"
      [0, 0.075, 0.15, 0.23].forEach((delay, idx) => {
        this.formantTone({
          startFreq: (480 + (idx % 2) * 140) * jitter,
          midFreq: (660 - (idx % 2) * 90) * jitter,
          endFreq: (370 + (idx % 2) * 60) * jitter,
          duration: 0.09,
          type: 'sawtooth',
          filterFreq: 1120,
          filterEndFreq: 860,
          filterQ: 3.5,
          volume: 0.095,
          delay,
          vibratoHz: 18,
          vibratoDepth: 26,
        });
      });
    } else if (kind === 'dog') {
      // เสียงสุนัขเห่าร่าเริง "โฮ่ง! โฮ่ง!"
      [0, 0.19].forEach((delay) => {
        this.formantTone({
          startFreq: 360 * jitter,
          midFreq: 520 * jitter,
          endFreq: 240 * jitter,
          duration: 0.12,
          type: 'sawtooth',
          filterFreq: 980,
          filterEndFreq: 560,
          filterQ: 2.2,
          volume: 0.15,
          delay,
        });
        this.noiseBurst({
          duration: 0.08,
          filterFreq: 1400,
          filterEndFreq: 680,
          filterQ: 1.4,
          volume: 0.08,
          delay,
        });
      });
    } else if (kind === 'shiba') {
      // เสียงสุนัขชิบะอินุสดใสเสียงแหลมสั้น "บ็อก! บ็อก!"
      [0, 0.14].forEach((delay, idx) => {
        this.formantTone({
          startFreq: (idx === 0 ? 480 : 540) * jitter,
          midFreq: (idx === 0 ? 690 : 760) * jitter,
          endFreq: 330 * jitter,
          duration: 0.095,
          type: 'sawtooth',
          filterFreq: 1380,
          filterEndFreq: 760,
          filterQ: 2.5,
          volume: 0.135,
          delay,
        });
        this.noiseBurst({
          duration: 0.06,
          filterFreq: 1800,
          filterEndFreq: 900,
          filterQ: 1.6,
          volume: 0.06,
          delay,
        });
      });
    } else if (kind === 'cat') {
      // เสียงแมวร้อง "เมี้ยว~" อ้อนๆ
      this.formantTone({
        startFreq: 520 * jitter,
        midFreq: 760 * jitter,
        endFreq: 470 * jitter,
        duration: 0.44,
        type: 'triangle',
        filterFreq: 1380,
        filterEndFreq: 860,
        filterQ: 3.0,
        volume: 0.16,
        vibratoHz: 5.5,
        vibratoDepth: 10,
      });
      this.tone(760 * jitter, 460 * jitter, 0.34, 'sine', 0.055, 0.04);
    } else if (kind === 'persian') {
      // เสียงแมวเปอร์เซียหวานนุ่ม "เมี้ยว~" + ครางเพอร์เบาๆ
      this.formantTone({
        startFreq: 610 * jitter,
        midFreq: 840 * jitter,
        endFreq: 560 * jitter,
        duration: 0.48,
        type: 'triangle',
        filterFreq: 1520,
        filterEndFreq: 980,
        filterQ: 3.2,
        volume: 0.135,
        vibratoHz: 7.0,
        vibratoDepth: 8,
      });
      this.tone(860 * jitter, 580 * jitter, 0.38, 'sine', 0.05, 0.03);
    } else {
      // เสียงน้ำกระเพื่อมและฟองน้ำสำหรับบ่อปลา
      this.noiseBurst({
        duration: 0.24,
        filterType: 'bandpass',
        filterFreq: 1800,
        filterEndFreq: 650,
        filterQ: 1.1,
        volume: 0.085,
      });
      this.tone(360 * jitter, 760 * jitter, 0.11, 'sine', 0.075, 0.03);
      this.tone(520 * jitter, 980 * jitter, 0.09, 'sine', 0.06, 0.12);
      this.tone(420 * jitter, 680 * jitter, 0.08, 'sine', 0.045, 0.22);
    }
  }

  playClearObstacle(tool: 'axe' | 'saw' | 'dynamite' | 'tnt' | 'shovel' | 'pickaxe') {
    if (tool === 'dynamite' || tool === 'tnt') {
      this.noiseBurst({ duration: tool === 'tnt' ? 0.56 : 0.42, filterType: 'lowpass', filterFreq: 950, filterEndFreq: 100, volume: tool === 'tnt' ? 0.22 : 0.18 });
      this.tone(tool === 'tnt' ? 95 : 120, 42, 0.38, 'sawtooth', 0.1);
      this.tone(90, 40, 0.28, 'triangle', 0.07, 0.04);
    } else if (tool === 'shovel') {
      this.noiseBurst({ duration: 0.22, filterType: 'bandpass', filterFreq: 680, filterEndFreq: 320, volume: 0.1 });
      this.tone(180, 110, 0.1, 'triangle', 0.06);
    } else if (tool === 'pickaxe') {
      this.tone(1280, 820, 0.09, 'triangle', 0.08);
      this.tone(1920, 1100, 0.07, 'sine', 0.04, 0.03);
    } else {
      this.tone(210, 95, 0.1, 'triangle', 0.085);
      this.tone(320, 140, 0.08, 'sine', 0.04, 0.09);
    }
  }

  playDtmfTone(key: string) {
    const matrix: Record<string, [number, number]> = {
      '1': [697, 1209],
      '2': [697, 1336],
      '3': [697, 1477],
      '4': [770, 1209],
      '5': [770, 1336],
      '6': [770, 1477],
      '7': [852, 1209],
      '8': [852, 1336],
      '9': [852, 1477],
      '*': [941, 1209],
      '0': [941, 1336],
      '#': [941, 1477],
    };
    const freqs = matrix[key];
    if (!freqs) {
      this.tone(520, 480, 0.05, 'sine', 0.04, 0, 'sfx');
      return;
    }
    this.tone(freqs[0], freqs[0], 0.095, 'sine', 0.055, 0, 'sfx');
    this.tone(freqs[1], freqs[1], 0.095, 'sine', 0.05, 0, 'sfx');
  }

  playRingbackTone() {
    // Classic soft dual-tone caller ringback (440 Hz + 480 Hz)
    this.tone(440, 440, 0.55, 'sine', 0.032, 0, 'sfx');
    this.tone(480, 480, 0.55, 'sine', 0.028, 0, 'sfx');
  }

  // ---------- Music Channel (Acoustic Fingerstyle Loop) ----------

  setMusicEnabled(enabled: boolean) {
    this.musicOn = enabled;
    if (!enabled) {
      if (this.musicTimer !== null) {
        window.clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      return;
    }
    if (this.musicTimer !== null) return;
    const pattern = [
      196.0, 293.66, 392.0, 493.88, 392.0, 293.66,
      164.81, 246.94, 329.63, 392.0, 329.63, 246.94,
      130.81, 261.63, 329.63, 392.0, 329.63, 261.63,
      146.83, 293.66, 369.99, 440.0, 369.99, 293.66,
    ];
    this.musicTimer = window.setInterval(() => {
      if (!this.musicOn || this.masterMuted) return;
      const freq = pattern[this.musicStep % pattern.length];
      this.tone(freq, freq * 0.996, 0.42, 'triangle', 0.018, 0, 'music');
      this.musicStep += 1;
    }, 340);
  }

  // ---------- Ambient Weather & Time Channel ----------

  private stopRainNoise() {
    try {
      if (this.rainGain && this.ctx) {
        this.rainGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.2);
      }
      if (this.rainNode) {
        const src = this.rainNode as AudioBufferSourceNode;
        window.setTimeout(() => {
          try {
            src.stop();
          } catch {}
        }, 450);
      }
    } catch {}
    this.rainNode = null;
    this.rainGain = null;
  }

  private startRainNoise() {
    if (this.rainNode || this.masterMuted || !this.ambientEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.35;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1150;
    filter.Q.value = 0.7;
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    gain.gain.setTargetAtTime(0.018, ctx.currentTime, 0.6);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
    this.rainNode = noise;
    this.rainGain = gain;
  }

  private syncAmbientState() {
    if (typeof window === 'undefined') return;
    const active = !this.masterMuted && this.ambientEnabled;
    if (!active) {
      this.stopRainNoise();
      if (this.ambientTimer !== null) {
        window.clearInterval(this.ambientTimer);
        this.ambientTimer = null;
      }
      return;
    }
    if (this.currentWeather === 'rain') {
      this.startRainNoise();
    } else {
      this.stopRainNoise();
    }

    if (this.ambientTimer === null) {
      this.ambientTimer = window.setInterval(() => {
        if (this.masterMuted || !this.ambientEnabled) return;
        if (!this.ctx || this.ctx.state !== 'running') return;
        const r = Math.random();
        if (this.currentWeather === 'rain' && r < 0.14) {
          // ฟ้าร้องเบาๆ ไกลๆ
          this.tone(72, 42, 0.9, 'triangle', 0.025, 0, 'ambient');
        } else if (this.currentWeather === 'snow' && r < 0.18) {
          // กระดิ่งลมฤดูหนาวเบาๆ
          this.tone(1318 + r * 400, 1280, 0.35, 'sine', 0.012, 0, 'ambient');
        } else if ((this.currentPhase === 'morning' || this.currentWeather === 'spring') && r < 0.25) {
          // เสียงนกร้องยามเช้า / ฤดูใบไม้ผลิ
          const f = 1450 + Math.random() * 550;
          this.tone(f, f * 1.25, 0.09, 'sine', 0.014, 0, 'ambient');
          this.tone(f * 1.15, f * 1.38, 0.08, 'sine', 0.012, 0.12, 'ambient');
        }
      }, 3600);
    }
  }
}

export const farmAudio = new FarmAudio();
