import level11 from './world1/1-1.json';
import level12 from './world1/1-2.json';
import level13 from './world1/1-3.json';
import level21 from './world2/2-1.json';
import level22 from './world2/2-2.json';
import level23 from './world2/2-3.json';
import level31 from './world3/3-1.json';
import level32 from './world3/3-2.json';
import level33 from './world3/3-3.json';
import type { LevelDef } from '@/types';

export interface World {
  id: number;
  name: string;
  levels: LevelDef[];
}

export const WORLDS: World[] = [
  { id: 1, name: 'World 1 · Whispering Edge', levels: [level11, level12, level13] as LevelDef[] },
  { id: 2, name: 'World 2 · Rupsha Twilight', levels: [level21, level22, level23] as LevelDef[] },
  { id: 3, name: 'World 3 · BlackForest Citadel', levels: [level31, level32, level33] as LevelDef[] },
];

const EXTRA_LEVELS = new Map<string, LevelDef>();

/** Register a dynamic / AI-generated level so Game & Result scenes can find it by id. */
export function registerLevel(level: LevelDef): void {
  EXTRA_LEVELS.set(level.id, level);
}

/** Flat ordered list across all campaign worlds. */
export function allLevels(): LevelDef[] {
  return WORLDS.flatMap((w) => w.levels);
}

export function getLevel(id: string): LevelDef | undefined {
  return EXTRA_LEVELS.get(id) ?? allLevels().find((level) => level.id === id);
}

export function nextLevel(currentId: string): LevelDef | undefined {
  const levels = allLevels();
  const idx = levels.findIndex((level) => level.id === currentId);
  return idx >= 0 ? levels[idx + 1] : undefined;
}
