import { SAVE_KEY } from '@/config/game';
import type { ClearRank } from '@/types';

/** Minimal storage interface so the save system is testable in Node. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface BestEntry {
  coins: number;
  score: number;
  crystals?: number;
  bestTimeMs?: number;
  rank?: ClearRank;
}

export interface SaveData {
  version: 2;
  /** Level ids the player may enter. */
  unlocked: string[];
  /** Personal bests per level id. */
  best: Record<string, BestEntry>;
}

const DEFAULT_UNLOCKED = ['1-1'];
const RANK_ORDER: Record<ClearRank, number> = { S: 4, A: 3, B: 2, C: 1 };

export function computeClearRank(params: {
  crystals: number;
  totalCrystals: number;
  deaths: number;
  timeMs: number;
}): ClearRank {
  const allCrystals = params.totalCrystals === 0 || params.crystals >= params.totalCrystals;
  if (allCrystals && params.deaths === 0 && params.timeMs <= 75_000) return 'S';
  if ((allCrystals || params.crystals >= Math.max(1, params.totalCrystals - 1)) && params.deaths <= 1) {
    return 'A';
  }
  if (params.deaths <= 2) return 'B';
  return 'C';
}

function defaultSave(): SaveData {
  return { version: 2, unlocked: [...DEFAULT_UNLOCKED], best: {} };
}

function detectStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined') return null;
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

/**
 * Progress persistence. Migrates v1 saves cleanly to v2 while discarding
 * unknown save versions.
 */
export class SaveManager {
  private data: SaveData;

  constructor(private storage: StorageLike | null = detectStorage()) {
    this.data = this.load();
  }

  private load(): SaveData {
    if (!this.storage) return defaultSave();
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      return this.migrate(
        JSON.parse(raw) as Partial<{
          version: number;
          unlocked: string[];
          best: Record<string, BestEntry>;
        }>,
      );
    } catch {
      return defaultSave();
    }
  }

  private migrate(
    raw: Partial<{ version: number; unlocked: string[]; best: Record<string, BestEntry> }>,
  ): SaveData {
    if (raw.version !== 1 && raw.version !== 2) return defaultSave();
    return {
      version: 2,
      unlocked:
        Array.isArray(raw.unlocked) && raw.unlocked.length > 0
          ? [...new Set([...DEFAULT_UNLOCKED, ...raw.unlocked])]
          : [...DEFAULT_UNLOCKED],
      best: raw.best && typeof raw.best === 'object' ? raw.best : {},
    };
  }

  private persist(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch {
      // Private mode / quota — progress simply will not persist.
    }
  }

  get snapshot(): SaveData {
    return {
      version: this.data.version,
      unlocked: [...this.data.unlocked],
      best: { ...this.data.best },
    };
  }

  isUnlocked(levelId: string): boolean {
    return this.data.unlocked.includes(levelId);
  }

  unlock(levelId: string): void {
    if (this.isUnlocked(levelId)) return;
    this.data.unlocked.push(levelId);
    this.persist();
  }

  unlockAll(levelIds: string[]): void {
    let changed = false;
    for (const id of levelIds) {
      if (!this.isUnlocked(id)) {
        this.data.unlocked.push(id);
        changed = true;
      }
    }
    if (changed) this.persist();
  }

  bestFor(levelId: string): BestEntry | undefined {
    return this.data.best[levelId];
  }

  recordBest(levelId: string, entry: BestEntry): void {
    const previous = this.data.best[levelId];
    const bestTimeMs =
      entry.bestTimeMs && entry.bestTimeMs > 0
        ? previous?.bestTimeMs && previous.bestTimeMs > 0
          ? Math.min(previous.bestTimeMs, entry.bestTimeMs)
          : entry.bestTimeMs
        : previous?.bestTimeMs;

    const crystals =
      typeof entry.crystals === 'number' || typeof previous?.crystals === 'number'
        ? Math.max(previous?.crystals ?? 0, entry.crystals ?? 0)
        : undefined;

    const rank =
      entry.rank && previous?.rank
        ? RANK_ORDER[entry.rank] >= RANK_ORDER[previous.rank]
          ? entry.rank
          : previous.rank
        : entry.rank ?? previous?.rank;

    this.data.best[levelId] = {
      coins: Math.max(previous?.coins ?? 0, entry.coins),
      score: Math.max(previous?.score ?? 0, entry.score),
      ...(crystals !== undefined ? { crystals } : {}),
      ...(bestTimeMs !== undefined ? { bestTimeMs } : {}),
      ...(rank !== undefined ? { rank } : {}),
    };
    this.persist();
  }

  reset(): void {
    this.data = defaultSave();
    this.persist();
  }
}

export const save = new SaveManager();
