import { bus } from '@/core/EventBus';

export type SoundEffect =
  | 'jump'
  | 'doubleJump'
  | 'wallJump'
  | 'dash'
  | 'coin'
  | 'crystal'
  | 'heal'
  | 'stomp'
  | 'spring'
  | 'switch'
  | 'checkpoint'
  | 'hurt'
  | 'bossHit'
  | 'complete'
  | 'gameover'
  | 'ui';

const MUTE_KEY = 'decodify.muted.v1';

/**
 * Zero-dependency Web Audio API procedural synthesizer.
 * Supports combo pitch-scaling on stomps and persistent mute toggle.
 */
class AudioSynth {
  private ctx: AudioContext | null = null;
  private muted = false;
  private bgmTimer: number | null = null;
  private bgmStep = 0;

  constructor() {
    try {
      if (typeof localStorage !== 'undefined') {
        this.muted = localStorage.getItem(MUTE_KEY) === '1';
      }
    } catch {
      this.muted = false;
    }
  }

  get isMuted(): boolean {
    return this.muted;
  }

  /** Unlock/resume audio context safely on first user gesture. */
  unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
      }
    } catch {
      // Ignore private mode errors.
    }
    bus.emit('mute:changed', { muted: this.muted });
    return this.muted;
  }

  startMusic(): void {
    if (typeof window === 'undefined' || this.bgmTimer !== null) return;
    const notes = [220, 0, 261.63, 329.63, 293.66, 0, 392, 329.63, 196, 0, 246.94, 293.66, 261.63, 0, 329.63, 261.63];
    this.bgmTimer = window.setInterval(() => {
      if (this.muted) return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      const freq = notes[this.bgmStep % notes.length];
      this.bgmStep += 1;
      if (!freq) return;
      this.tone(freq, 'triangle', 0.14, 0.025, freq * 0.99);
    }, 220);
  }

  stopMusic(): void {
    if (typeof window === 'undefined' || this.bgmTimer === null) return;
    window.clearInterval(this.bgmTimer);
    this.bgmTimer = null;
  }

  play(effect: SoundEffect, combo = 1): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
      return;
    }

    const pitchScale = Math.min(1.6, 1 + Math.max(0, combo - 1) * 0.12);

    switch (effect) {
      case 'jump':
        this.tone(240, 'square', 0.11, 0.06, 520);
        break;
      case 'doubleJump':
        this.tone(420, 'triangle', 0.12, 0.08, 820);
        break;
      case 'wallJump':
        this.tone(320, 'square', 0.09, 0.06, 680);
        break;
      case 'dash':
        this.tone(520, 'sawtooth', 0.11, 0.05, 160);
        break;
      case 'coin':
        this.tone(987.77, 'square', 0.06, 0.05, 987.77, 0);
        this.tone(1318.51, 'square', 0.14, 0.05, 1318.51, 0.055);
        break;
      case 'crystal':
        this.tone(659.25, 'triangle', 0.09, 0.08, 659.25, 0);
        this.tone(830.61, 'triangle', 0.09, 0.08, 830.61, 0.06);
        this.tone(1174.66, 'triangle', 0.2, 0.09, 1318.51, 0.12);
        break;
      case 'heal':
        this.tone(523.25, 'sine', 0.09, 0.08, 659.25, 0);
        this.tone(783.99, 'sine', 0.15, 0.08, 1046.5, 0.08);
        break;
      case 'stomp':
        this.tone(280 * pitchScale, 'square', 0.1, 0.08, 95 * pitchScale);
        break;
      case 'spring':
        this.tone(240, 'triangle', 0.18, 0.09, 900);
        break;
      case 'switch':
        this.tone(440, 'square', 0.06, 0.05, 660, 0);
        this.tone(880, 'triangle', 0.12, 0.06, 880, 0.05);
        break;
      case 'checkpoint':
        this.tone(523.25, 'triangle', 0.08, 0.07, 523.25, 0);
        this.tone(659.25, 'triangle', 0.08, 0.07, 659.25, 0.07);
        this.tone(783.99, 'triangle', 0.18, 0.08, 1046.5, 0.14);
        break;
      case 'hurt':
        this.tone(200, 'sawtooth', 0.22, 0.08, 65);
        break;
      case 'bossHit':
        this.tone(160, 'sawtooth', 0.16, 0.1, 70, 0);
        this.tone(480, 'square', 0.12, 0.06, 220, 0.05);
        break;
      case 'complete':
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          this.tone(freq, 'triangle', 0.18, 0.08, freq, i * 0.085);
        });
        break;
      case 'gameover':
        [392, 349.23, 311.13, 261.63].forEach((freq, i) => {
          this.tone(freq, 'sawtooth', 0.2, 0.05, freq * 0.96, i * 0.12);
        });
        break;
      case 'ui':
        this.tone(660, 'triangle', 0.05, 0.04, 780);
        break;
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      try {
        this.ctx = new Ctor();
      } catch {
        return null;
      }
    }
    return this.ctx;
  }

  private tone(
    startFreq: number,
    type: OscillatorType,
    durationSec: number,
    volume: number,
    endFreq: number,
    delaySec = 0,
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, startFreq), now);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }
}

export const audio = new AudioSynth();
