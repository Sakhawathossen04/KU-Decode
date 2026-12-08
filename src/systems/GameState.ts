import { bus } from '@/core/EventBus';

export interface CheckpointSnapshot {
  x: number;
  y: number;
}

/**
 * Run state that must survive a scene restart: lives, coins, score, crystals,
 * checkpoints, and per-level death/timer metrics.
 *
 * Tracks a snapshot at the start of each level so manual restarts (`R`) or
 * non-checkpoint respawns roll back cleanly and cannot farm infinite coins/score.
 */
class GameState {
  lives = 3;
  /** Coins collected across the whole run. */
  coins = 0;
  score = 0;
  /** Coins collected in the current level. */
  levelCoins = 0;
  /** Rare Data Crystals collected in the current level. */
  levelCrystals = 0;
  totalLevelCrystals = 0;
  /** Deaths in the current level (drives adaptive hints and result stats). */
  levelDeaths = 0;
  /** Elapsed time in the current level, ms. */
  levelElapsedMs = 0;
  currentLevelId = '';
  activeBoss: { name: string; hp: number; maxHp: number } | null = null;

  checkpoint: CheckpointSnapshot | null = null;
  /** Item keys already collected since reaching the checkpoint (prevents re-farming). */
  private collectedIds = new Set<string>();
  private runSnapshot = { coins: 0, score: 0 };

  startRun(levelId: string): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.runSnapshot = { coins: 0, score: 0 };
    this.startLevel(levelId, true);
  }

  /**
   * Enter a level.
   * When `freshEntry` is true, records a rollback snapshot and clears checkpoints.
   * When `freshEntry` is false (e.g. respawn after losing a life), keeps active
   * checkpoint state or rolls back to the level-entry snapshot if no checkpoint.
   */
  startLevel(levelId: string, freshEntry = true): void {
    const switchingLevel = this.currentLevelId !== levelId;
    this.currentLevelId = levelId;

    if (freshEntry || switchingLevel) {
      this.runSnapshot = { coins: this.coins, score: this.score };
      this.levelCoins = 0;
      this.levelCrystals = 0;
      this.totalLevelCrystals = 0;
      this.levelDeaths = 0;
      this.levelElapsedMs = 0;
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

  /** Explicit player restart (`R`): reset current level cleanly without farming. */
  restartCurrentLevel(): void {
    this.coins = this.runSnapshot.coins;
    this.score = this.runSnapshot.score;
    this.levelCoins = 0;
    this.levelCrystals = 0;
    this.levelElapsedMs = 0;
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

  addScore(points: number): void {
    this.score += points;
    bus.emit('score:changed', { score: this.score });
  }

  addElapsed(deltaMs: number): void {
    this.levelElapsedMs += deltaMs;
  }

  /** Returns true when the player still has lives left. */
  loseLife(): boolean {
    this.lives = Math.max(0, this.lives - 1);
    this.levelDeaths += 1;
    bus.emit('lives:changed', { lives: this.lives });
    return this.lives > 0;
  }

  reset(): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.levelCoins = 0;
    this.levelCrystals = 0;
    this.totalLevelCrystals = 0;
    this.levelDeaths = 0;
    this.levelElapsedMs = 0;
    this.currentLevelId = '';
    this.checkpoint = null;
    this.activeBoss = null;
    this.collectedIds.clear();
    this.runSnapshot = { coins: 0, score: 0 };
  }
}

export const gameState = new GameState();
