import type Phaser from 'phaser';
import { MUSIC, SFX } from '@/core/assets';
import { bus } from '@/core/EventBus';

export type SoundEffect =
  | 'jump'
  | 'doubleJump'
  | 'wallJump'
  | 'dash'
  | 'land'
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
  | 'ui'
  | 'ferryBell'
  | 'ferryDepart'
  | 'ferryArrive'
  | 'ferryLastcall'
  | 'ferryHorn';

const MUTE_KEY = 'decodify.muted.v1';

/** Minimum cooldown per cue (ms) so rapid overlaps never clip or double-fire. */
const MIN_GAP_MS: Partial<Record<SoundEffect, number>> = {
  coin: 55,
  jump: 85,
  doubleJump: 90,
  wallJump: 90,
  dash: 120,
  land: 110,
  crystal: 100,
  stomp: 80,
  spring: 130,
  switch: 120,
  checkpoint: 220,
  hurt: 240,
  bossHit: 180,
  ui: 70,
  ferryBell: 320,
  ferryDepart: 350,
  ferryArrive: 350,
  ferryLastcall: 350,
  ferryHorn: 400,
};

/** Maps clean single SFX keys to preloaded Phaser `.ogg` keys. */
const PHASER_SFX_MAP: Partial<Record<SoundEffect, { key: string; volume: number }>> = {
  jump: { key: SFX.jump, volume: 0.42 },
  land: { key: SFX.land, volume: 0.25 },
  spring: { key: SFX.spring, volume: 0.48 },
  coin: { key: SFX.coin, volume: 0.42 },
  crystal: { key: SFX.crystal, volume: 0.55 },
  switch: { key: SFX.signal, volume: 0.46 },
  checkpoint: { key: SFX.signal, volume: 0.55 },
  hurt: { key: SFX.hurt, volume: 0.55 },
  complete: { key: SFX.victory, volume: 0.52 },
  gameover: { key: SFX.gameover, volume: 0.52 },
  ui: { key: SFX.ui, volume: 0.4 },
  ferryBell: { key: SFX.dockBell, volume: 0.42 },
  ferryDepart: { key: SFX.ferryDepart, volume: 0.46 },
  ferryArrive: { key: SFX.ferryArrive, volume: 0.44 },
  ferryLastcall: { key: SFX.ferryLastcall, volume: 0.52 },
  ferryHorn: { key: SFX.ferryHorn, volume: 0.44 },
};

/**
 * Unified single-channel audio controller.
 *
 * Plays loaded `.ogg` music & SFX cleanly without stacking or clipping:
 * - Only ONE background music loop ever runs at a time (`currentMusic`).
 * - Every SFX enforces `MIN_GAP_MS` cooldown and stops any prior instance
 *   of the same cue before starting, preventing muddy audio overlap.
 * - Falls back seamlessly to Web Audio synth cues for cyber mechanics or when
 *   audio assets are unavailable (e.g., headless tests or muted browsers).
 */
class AudioController {
  private ctx: AudioContext | null = null;
  private soundMgr: Phaser.Sound.BaseSoundManager | null = null;
  private currentMusic: Phaser.Sound.BaseSound | null = null;
  private currentMusicKey = '';
  private desiredMusicKey: string = MUSIC.title;
  private activeSfx = new Map<SoundEffect, Phaser.Sound.BaseSound>();
  private lastPlayedAt = new Map<SoundEffect, number>();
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

  bindSoundManager(manager: Phaser.Sound.BaseSoundManager): void {
    this.soundMgr = manager;
    manager.mute = this.muted;
  }

  /** Unlock/resume audio context safely on first user gesture. */
  unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
    const sm = this.soundMgr as (Phaser.Sound.BaseSoundManager & { unlock?: () => void }) | null;
    if (sm && typeof sm.unlock === 'function') {
      sm.unlock();
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.soundMgr) {
      this.soundMgr.mute = this.muted;
    }
    if (this.muted) {
      this.stopSfx();
      this.currentMusic?.pause();
    } else if (this.currentMusic?.isPaused) {
      this.currentMusic.resume();
    } else if (this.desiredMusicKey) {
      this.startMusic(this.desiredMusicKey);
    }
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

  startMusic(trackKey: string = this.desiredMusicKey || MUSIC.title): void {
    this.desiredMusicKey = trackKey;
    if (this.muted) return;

    const sm = this.soundMgr;
    if (sm && this.hasLoadedAudio(sm, trackKey)) {
      if (this.currentMusicKey === trackKey && this.currentMusic?.isPlaying) {
        return;
      }
      this.stopSynthMusic();
      if (this.currentMusic) {
        this.currentMusic.stop();
        this.currentMusic.destroy();
        this.currentMusic = null;
      }
      try {
        const music = sm.add(trackKey, { loop: true, volume: 0.24 });
        music.play();
        this.currentMusic = music;
        this.currentMusicKey = trackKey;
        return;
      } catch {
        // Fall through cleanly to lightweight synth ambient track.
      }
    }

    this.startSynthMusic();
  }

  stopMusic(): void {
    if (this.currentMusic) {
      this.currentMusic.stop();
      this.currentMusic.destroy();
      this.currentMusic = null;
      this.currentMusicKey = '';
    }
    this.stopSynthMusic();
  }

  /** Stop all transient sound effects cleanly (used on scene reset, death, and mute). */
  stopSfx(): void {
    for (const sfx of this.activeSfx.values()) {
      try {
        sfx.stop();
        sfx.destroy();
      } catch {
        // Already destroyed by scene teardown.
      }
    }
    this.activeSfx.clear();
  }

  play(effect: SoundEffect, combo = 1): void {
    if (this.muted) return;

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const minGap = MIN_GAP_MS[effect] ?? 0;
    const prevMs = this.lastPlayedAt.get(effect) ?? 0;
    if (minGap > 0 && nowMs - prevMs < minGap) return;
    this.lastPlayedAt.set(effect, nowMs);

    const mapping = PHASER_SFX_MAP[effect];
    const sm = this.soundMgr;
    if (mapping && sm && this.hasLoadedAudio(sm, mapping.key)) {
      const prior = this.activeSfx.get(effect);
      if (prior) {
        try {
          prior.stop();
          prior.destroy();
        } catch {
          // Ignore stale handles.
        }
        this.activeSfx.delete(effect);
      }
      try {
        const rate = effect === 'stomp' ? Math.min(1.4, 1 + Math.max(0, combo - 1) * 0.08) : 1;
        const sound = sm.add(mapping.key, { volume: mapping.volume, rate });
        sound.once('complete', () => {
          if (this.activeSfx.get(effect) === sound) {
            this.activeSfx.delete(effect);
          }
          sound.destroy();
        });
        sound.play();
        this.activeSfx.set(effect, sound);
        return;
      } catch {
        // Fall through to crisp Web Audio cue below.
      }
    }

    this.playSynthEffect(effect, combo);
  }

  private hasLoadedAudio(sm: Phaser.Sound.BaseSoundManager, key: string): boolean {
    const cache = sm.game?.cache?.audio;
    return Boolean(cache && cache.exists(key));
  }

  private startSynthMusic(): void {
    if (typeof window === 'undefined' || this.bgmTimer !== null) return;
    const notes = [220, 0, 261.63, 329.63, 293.66, 0, 392, 329.63, 196, 0, 246.94, 293.66, 261.63, 0, 329.63, 261.63];
    this.bgmTimer = window.setInterval(() => {
      if (this.muted || this.currentMusic?.isPlaying) return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      const freq = notes[this.bgmStep % notes.length];
      this.bgmStep += 1;
      if (!freq) return;
      this.tone(freq, 'triangle', 0.14, 0.022, freq * 0.99);
    }, 240);
  }

  private stopSynthMusic(): void {
    if (typeof window === 'undefined' || this.bgmTimer === null) return;
    window.clearInterval(this.bgmTimer);
    this.bgmTimer = null;
  }

  private playSynthEffect(effect: SoundEffect, combo: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
      return;
    }

    const pitchScale = Math.min(1.6, 1 + Math.max(0, combo - 1) * 0.12);

    switch (effect) {
      case 'jump':
        this.tone(240, 'square', 0.1, 0.05, 520);
        break;
      case 'doubleJump':
        this.tone(420, 'triangle', 0.11, 0.07, 820);
        break;
      case 'wallJump':
        this.tone(320, 'square', 0.09, 0.055, 680);
        break;
      case 'dash':
        this.tone(520, 'sawtooth', 0.1, 0.045, 160);
        break;
      case 'land':
        this.tone(130, 'triangle', 0.045, 0.035, 85);
        break;
      case 'coin':
        this.tone(987.77, 'square', 0.055, 0.045, 987.77, 0);
        this.tone(1318.51, 'square', 0.12, 0.045, 1318.51, 0.05);
        break;
      case 'crystal':
        this.tone(659.25, 'triangle', 0.08, 0.07, 659.25, 0);
        this.tone(830.61, 'triangle', 0.08, 0.07, 830.61, 0.055);
        this.tone(1174.66, 'triangle', 0.16, 0.08, 1318.51, 0.11);
        break;
      case 'heal':
        this.tone(523.25, 'sine', 0.08, 0.07, 659.25, 0);
        this.tone(783.99, 'sine', 0.14, 0.07, 1046.5, 0.075);
        break;
      case 'stomp':
        this.tone(280 * pitchScale, 'square', 0.09, 0.07, 95 * pitchScale);
        break;
      case 'spring':
        this.tone(240, 'triangle', 0.16, 0.08, 900);
        break;
      case 'switch':
        this.tone(440, 'square', 0.06, 0.045, 660, 0);
        this.tone(880, 'triangle', 0.11, 0.055, 880, 0.045);
        break;
      case 'checkpoint':
        this.tone(523.25, 'triangle', 0.07, 0.06, 523.25, 0);
        this.tone(659.25, 'triangle', 0.07, 0.06, 659.25, 0.065);
        this.tone(783.99, 'triangle', 0.15, 0.07, 1046.5, 0.13);
        break;
      case 'hurt':
        this.tone(200, 'sawtooth', 0.18, 0.07, 65);
        break;
      case 'bossHit':
        this.tone(160, 'sawtooth', 0.14, 0.085, 70, 0);
        this.tone(480, 'square', 0.1, 0.055, 220, 0.045);
        break;
      case 'complete':
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
          this.tone(freq, 'triangle', 0.16, 0.07, freq, i * 0.08);
        });
        break;
      case 'gameover':
        [392, 349.23, 311.13, 261.63].forEach((freq, i) => {
          this.tone(freq, 'sawtooth', 0.18, 0.045, freq * 0.96, i * 0.11);
        });
        break;
      case 'ferryBell':
      case 'ferryArrive':
        this.tone(740, 'sine', 0.14, 0.06, 880);
        break;
      case 'ferryLastcall':
        this.tone(880, 'triangle', 0.1, 0.06, 880, 0);
        this.tone(988, 'triangle', 0.14, 0.06, 988, 0.11);
        break;
      case 'ferryDepart':
      case 'ferryHorn':
        this.tone(196, 'sawtooth', 0.22, 0.05, 185);
        break;
      case 'ui':
        this.tone(660, 'triangle', 0.045, 0.035, 780);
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

export const audio = new AudioController();
