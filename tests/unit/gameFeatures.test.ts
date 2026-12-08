import { describe, expect, it } from 'vitest';
import { buildSeededCipherRoom } from '@/ai/cipherGenerator';
import { WORLDS } from '@/levels/worlds';
import { BOARDING_MS, DOCK_MS, ferryPosition, WARNING_MS } from '@/systems/FerrySchedule';
import { gameState } from '@/systems/GameState';
import { computeClearRank, SaveManager, type StorageLike } from '@/systems/SaveManager';
import { validateLevel } from '@/utils/validateLevel';

function memoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

describe('GameState anti-farming, combos, heal & assist flow', () => {
  it('rolls back level coins and score on explicit restartCurrentLevel()', () => {
    gameState.reset();
    gameState.startRun('1-1');
    gameState.addCoin();
    gameState.addCoin();
    gameState.addCrystal();
    expect(gameState.coins).toBe(2);
    expect(gameState.score).toBe(70);

    gameState.restartCurrentLevel();
    expect(gameState.coins).toBe(0);
    expect(gameState.levelCoins).toBe(0);
    expect(gameState.levelCrystals).toBe(0);
    expect(gameState.score).toBe(0);
  });

  it('preserves checkpoint and collected items across a non-fresh death respawn', () => {
    gameState.reset();
    gameState.startRun('1-2');
    gameState.addCoin();
    gameState.markCollected('coin:100,200');
    gameState.setCheckpoint(512, 420);

    gameState.loseLife();
    gameState.startLevel('1-2', false);

    expect(gameState.checkpoint).toEqual({ x: 512, y: 420 });
    expect(gameState.coins).toBe(1);
    expect(gameState.isCollected('coin:100,200')).toBe(true);
  });

  it('tracks air stomp combos, life healing, and max lives cap', () => {
    gameState.reset();
    gameState.startRun('1-3');
    expect(gameState.nextCombo()).toBe(1);
    expect(gameState.nextCombo()).toBe(2);
    expect(gameState.maxCombo).toBe(2);
    gameState.resetCombo();
    expect(gameState.stompCombo).toBe(0);

    gameState.loseLife();
    expect(gameState.lives).toBe(2);
    expect(gameState.healLife()).toBe(true);
    expect(gameState.lives).toBe(3);
    expect(gameState.healLife()).toBe(false);
    expect(gameState.score).toBe(25);
  });
});

describe('SaveManager v2 migration & Rank calculation', () => {
  it('migrates v1 saves cleanly and keeps best crystals, rank, & fastest clear time', () => {
    const storage = memoryStorage();
    storage.setItem(
      'decodify.save.v1',
      JSON.stringify({
        version: 1,
        unlocked: ['1-1', '1-2'],
        best: { '1-1': { coins: 8, score: 200 } },
      }),
    );

    const save = new SaveManager(storage);
    expect(save.isUnlocked('1-2')).toBe(true);
    save.recordBest('1-1', { coins: 6, score: 350, crystals: 2, bestTimeMs: 18500, rank: 'A' });
    save.recordBest('1-1', { coins: 12, score: 300, crystals: 3, bestTimeMs: 14200, rank: 'S' });
    save.recordBest('1-1', { coins: 5, score: 100, crystals: 1, bestTimeMs: 25000, rank: 'B' });

    expect(save.bestFor('1-1')).toEqual({
      coins: 12,
      score: 350,
      crystals: 3,
      bestTimeMs: 14200,
      rank: 'S',
    });
  });

  it('computes S/A/B/C clear ranks accurately', () => {
    expect(computeClearRank({ crystals: 3, totalCrystals: 3, deaths: 0, timeMs: 32000 })).toBe('S');
    expect(computeClearRank({ crystals: 2, totalCrystals: 3, deaths: 1, timeMs: 40000 })).toBe('A');
    expect(computeClearRank({ crystals: 0, totalCrystals: 3, deaths: 2, timeMs: 60000 })).toBe('B');
    expect(computeClearRank({ crystals: 0, totalCrystals: 3, deaths: 4, timeMs: 90000 })).toBe('C');
  });
});

describe('Campaign structural integrity (1-1 through 3-3)', () => {
  it('verifies all 9 stages pass validation, have 3 crystals, solid goal floors, and paired gates', () => {
    const levels = WORLDS.flatMap((w) => w.levels);
    expect(levels.map((l) => l.id)).toEqual(['1-1', '1-2', '1-3', '2-1', '2-2', '2-3', '3-1', '3-2', '3-3']);

    for (const lvl of levels) {
      const { errors, warnings } = validateLevel(lvl, lvl.id);
      expect(errors).toEqual([]);
      expect(warnings).toEqual([]);

      const objects = lvl.objects ?? [];
      expect(objects.filter((o) => o.type === 'crystal').length).toBe(3);

      const goal = objects.find((o) => o.type === 'goal');
      expect(goal).toBeTruthy();
      if (goal) {
        const floorChar = lvl.map[goal.y + 1]?.[goal.x];
        expect(lvl.legend[floorChar ?? '']).toBe('solid');
      }

      const switches = new Set(
        objects.filter((o) => o.type === 'switch').map((o) => String(o.channel ?? 'a')),
      );
      if (objects.some((o) => o.type === 'enemy.sentinel')) switches.add('boss');
      for (const gate of objects.filter((o) => o.type === 'gate')) {
        expect(switches.has(String(gate.channel ?? 'a'))).toBe(true);
      }
    }
  });
});

describe('Ferry schedule cycle', () => {
  it('progresses cleanly through dock BOARD, LAST CALL, CROSSING, and RETURNING states', () => {
    const start = ferryPosition(0, 2000);
    expect(start.docked).toBe(true);
    expect(start.position).toBe(0);

    const warn = ferryPosition(BOARDING_MS + 10, 2000);
    expect(warn.docked).toBe(true);
    expect(warn.remaining).toBeLessThanOrEqual(WARNING_MS);

    const midCross = ferryPosition(DOCK_MS + 1000, 2000);
    expect(midCross.docked).toBe(false);
    expect(midCross.returning).toBe(false);
    expect(midCross.position).toBeCloseTo(0.5, 2);

    const returning = ferryPosition(DOCK_MS + 2000 + DOCK_MS + 1000, 2000);
    expect(returning.docked).toBe(false);
    expect(returning.returning).toBe(true);
    expect(returning.position).toBeCloseTo(0.5, 2);
  });
});

describe('Offline AI Cipher Room fallback generator', () => {
  it('produces valid, playable LevelDef maps across diverse seeds', () => {
    for (let seed = 100; seed < 120; seed++) {
      const level = buildSeededCipherRoom(seed);
      const { errors } = validateLevel(level, `seed-${seed}`);
      expect(errors, `seed ${seed} errors: ${errors.join('; ')}`).toEqual([]);
      expect((level.objects ?? []).some((o) => o.type === 'goal')).toBe(true);
      expect((level.objects ?? []).filter((o) => o.type === 'crystal').length).toBe(3);
    }
  });
});
