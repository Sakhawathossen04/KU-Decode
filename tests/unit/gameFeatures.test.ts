import { describe, expect, it } from 'vitest';
import { buildSeededCipherRoom } from '@/ai/cipherGenerator';
import { gameState } from '@/systems/GameState';
import { SaveManager, type StorageLike } from '@/systems/SaveManager';
import { validateLevel } from '@/utils/validateLevel';

function memoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

describe('GameState anti-farming & checkpoint flow', () => {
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
});

describe('SaveManager v2 migration & best tracking', () => {
  it('migrates v1 saves cleanly and keeps best crystals & fastest clear time', () => {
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
    save.recordBest('1-1', { coins: 6, score: 350, crystals: 2, bestTimeMs: 18500 });
    save.recordBest('1-1', { coins: 12, score: 300, crystals: 3, bestTimeMs: 14200 });

    expect(save.bestFor('1-1')).toEqual({
      coins: 12,
      score: 350,
      crystals: 3,
      bestTimeMs: 14200,
    });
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
