import level11 from './world1/1-1.json';
import level12 from './world1/1-2.json';
import level13 from './world1/1-3.json';
import level21 from './world2/2-1.json';
import level22 from './world2/2-2.json';
import type { LevelDef } from '@/types';

/**
 * The world & level registry.
 * World 1 introduces movement, switches, and vertical climbs; World 2 enters
 * the BlackForest Core and culminates in the Cipher Vault mini-boss.
 */
export interface World {
  id: number;
  name: string;
  levels: LevelDef[];
}

export const WORLDS: World[] = [
  {
    id: 1,
    name: 'World 1 · Whispering Edge',
    levels: [
      level11 as unknown as LevelDef,
      level12 as unknown as LevelDef,
      level13 as unknown as LevelDef,
    ],
  },
  {
    id: 2,
    name: 'World 2 · BlackForest Core',
    levels: [
      level21 as unknown as LevelDef,
      level22 as unknown as LevelDef,
    ],
  },
];

const runtimeLevels = new Map<string, LevelDef>();

/** Register a level built at runtime (e.g. AI Cipher Room). */
export function registerLevel(level: LevelDef): void {
  runtimeLevels.set(level.id, level);
}

export function allLevels(): LevelDef[] {
  return [...WORLDS.flatMap((world) => world.levels), ...runtimeLevels.values()];
}

export function getLevel(id: string): LevelDef | undefined {
  return allLevels().find((level) => level.id === id);
}

export function nextLevel(id: string): LevelDef | undefined {
  const worldLevels = WORLDS.flatMap((world) => world.levels);
  const index = worldLevels.findIndex((level) => level.id === id);
  return index >= 0 ? worldLevels[index + 1] : undefined;
}

export function levelNumber(id: string): number {
  return allLevels().findIndex((level) => level.id === id) + 1;
}
