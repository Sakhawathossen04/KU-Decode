import { bus } from '@/core/EventBus';

export interface CheckpointSnapshot {
  x: number;
  y: number;
}

export interface AssistSettings {
  extraLives: boolean;
  slowMo: boolean;
}

const ASSIST_KEY = 'decodify.assist.v1';

/**
 * Run state that must survive a scene restart: lives, coins, score, crystals,
 * checkpoints, stomp combos, boss state, and persisted Track D assist options.
 */
class GameState {
  lives = 3;
  maxLives = 3;
  /** Coins collected across the whole run. */
  coins = 0;
  score = 0;
  /** Coins collected in the current level. */
  levelCoins = 0;
  /** Rare Data Crystals collected in the current level. */
  levelCrystals = 0;
  totalLevelCrystals = 0;
  /** Deaths in the current level. */
  levelDeaths = 0;
  /** Elapsed time in the current level, ms. */
  levelElapsedMs = 0;
  /** Consecutive air stomps without landing. */
  stompCombo = 0;
  maxCombo = 0;

  currentLevelId = '';
  activeBoss: { name: string; hp: number; maxHp: number } | null = null;
  checkpoint: CheckpointSnapshot | null = null;

  assist: AssistSettings = { extraLives: false, slowMo: false };

  private collectedIds = new Set<string>();
  private runSnapshot = { coins: 0, score: 0 };

  constructor() {
    this.loadAssist();
  }

  private loadAssist(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem(ASSIST_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<AssistSettings>;
      this.assist = {
        extraLives: Boolean(parsed.extraLives),
        slowMo: Boolean(parsed.slowMo),
      };
      this.maxLives = this.assist.extraLives ? 5 : 3;
    } catch {
      // Ignore corrupt assist config.
    }
  }

  private saveAssist(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(ASSIST_KEY, JSON.stringify(this.assist));
    } catch {
      // Ignore storage failures.
    }
  }

  toggleExtraLives(): boolean {
    this.assist.extraLives = !this.assist.extraLives;
    this.maxLives = this.assist.extraLives ? 5 : 3;
    if (this.assist.extraLives) {
      this.lives = Math.min(this.maxLives, this.lives + 2);
    } else {
      this.lives = Math.min(this.lives, this.maxLives);
    }
    this.saveAssist();
    bus.emit('lives:changed', { lives: this.lives, maxLives: this.maxLives });
    bus.emit('assist:changed', { ...this.assist });
    return this.assist.extraLives;
  }

  toggleSlowMo(): boolean {
    this.assist.slowMo = !this.assist.slowMo;
    this.saveAssist();
    bus.emit('assist:changed', { ...this.assist });
    return this.assist.slowMo;
  }

  startRun(levelId: string): void {
    this.maxLives = this.assist.extraLives ? 5 : 3;
    this.lives = this.maxLives;
    this.coins = 0;
    this.score = 0;
    this.runSnapshot = { coins: 0, score: 0 };
    this.startLevel(levelId, true);
  }

  startLevel(levelId: string, freshEntry = true): void {
    const switchingLevel = this.currentLevelId !== levelId;
    this.currentLevelId = levelId;
    this.stompCombo = 0;

    if (freshEntry || switchingLevel) {
      this.runSnapshot = { coins: this.coins, score: this.score };
      this.levelCoins = 0;
      this.levelCrystals = 0;
      this.totalLevelCrystals = 0;
      this.levelDeaths = 0;
      this.levelElapsedMs = 0;
      this.maxCombo = 0;
      this.checkpoint = null;
      this.activeBoss = null;
      this.collectedIds.clear();
      return;
    }

    this.activeBoss = null;
    if (!this.checkpoint) {
      this.coins = this.runSnapshot.coins;
      this.score = this.runSnapshot.score;
      this.levelCoins = 0;
      this.levelCrystals = 0;
      this.collectedIds.clear();
    }
  }

  restartCurrentLevel(): void {
    this.coins = this.runSnapshot.coins;
    this.score = this.runSnapshot.score;
    this.levelCoins = 0;
    this.levelCrystals = 0;
    this.levelElapsedMs = 0;
    this.stompCombo = 0;
    this.maxCombo = 0;
    this.checkpoint = null;
    this.activeBoss = null;
    this.collectedIds.clear();
  }

  setBoss(boss: { name: string; hp: number; maxHp: number } | null): void {
    this.activeBoss = boss;
    if (boss) {
      bus.emit('boss:changed', { active: true, ...boss });
    } else {
      bus.emit('boss:changed', { active: false, name: '', hp: 0, maxHp: 1 });
    }
  }

  setTotalCrystals(total: number): void {
    this.totalLevelCrystals = total;
    bus.emit('crystals:changed', { crystals: this.levelCrystals, total: this.totalLevelCrystals });
  }

  markCollected(key: string): void {
    this.collectedIds.add(key);
  }

  isCollected(key: string): boolean {
    return this.collectedIds.has(key);
  }

  setCheckpoint(x: number, y: number): void {
    this.checkpoint = { x, y };
    bus.emit('checkpoint:reached', { x, y });
  }

  addCoin(bonusScore = 0): void {
    this.coins += 1;
    this.levelCoins += 1;
    this.addScore(10 + bonusScore);
    bus.emit('coins:changed', { coins: this.coins });
  }

  addCrystal(): void {
    this.levelCrystals += 1;
    this.addScore(50);
    bus.emit('crystals:changed', { crystals: this.levelCrystals, total: this.totalLevelCrystals });
  }

  healLife(): boolean {
    if (this.lives >= this.maxLives) {
      this.addScore(25);
      return false;
    }
    this.lives += 1;
    bus.emit('lives:changed', { lives: this.lives, maxLives: this.maxLives });
    return true;
  }

  nextCombo(): number {
    this.stompCombo += 1;
    this.maxCombo = Math.max(this.maxCombo, this.stompCombo);
    return this.stompCombo;
  }

  resetCombo(): void {
    this.stompCombo = 0;
  }

  addScore(points: number): void {
    this.score += points;
    bus.emit('score:changed', { score: this.score });
  }

  addElapsed(deltaMs: number): void {
    this.levelElapsedMs += deltaMs;
  }

  loseLife(): boolean {
    this.lives = Math.max(0, this.lives - 1);
    this.levelDeaths += 1;
    this.stompCombo = 0;
    bus.emit('lives:changed', { lives: this.lives, maxLives: this.maxLives });
    return this.lives > 0;
  }

  reset(): void {
    this.maxLives = this.assist.extraLives ? 5 : 3;
    this.lives = this.maxLives;
    this.coins = 0;
    this.score = 0;
    this.levelCoins = 0;
    this.levelCrystals = 0;
    this.totalLevelCrystals = 0;
    this.levelDeaths = 0;
    this.levelElapsedMs = 0;
    this.stompCombo = 0;
    this.maxCombo = 0;
    this.currentLevelId = '';
    this.checkpoint = null;
    this.activeBoss = null;
    this.collectedIds.clear();
    this.runSnapshot = { coins: 0, score: 0 };
  }
}

export const gameState = new GameState();
