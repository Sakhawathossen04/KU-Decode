import { ART, MUSIC } from '@/core/assets';
import type { Theme, ThemeName } from '@/types';

/**
 * Visual themes combining crisp palette definitions with pixel-art sky
 * backdrops and clean single-track stage music.
 */
export const THEMES: Record<ThemeName, Theme> = {
  meadow: {
    sky: 0x7dc4e8,
    hillFar: 0x6b9f74,
    hillNear: 0x457d52,
    cloud: 0xf6fbff,
    accent: 0x4fae56,
    backdrop: ART.bgVillage,
    music: MUSIC.village,
  },
  cave: {
    sky: 0x16192b,
    hillFar: 0x252842,
    hillNear: 0x343859,
    cloud: 0x464a70,
    accent: 0x8f7bd8,
    backdrop: ART.bgForest,
    music: MUSIC.bazaar,
    stars: true,
  },
  dusk: {
    sky: 0x1e253d,
    hillFar: 0x383354,
    hillNear: 0x4d3a5e,
    cloud: 0xf0b8a8,
    accent: 0xe8b982,
    backdrop: ART.bgRiver,
    music: MUSIC.river,
    stars: true,
    fireflies: true,
  },
  river: {
    sky: 0x102a38,
    hillFar: 0x1a3e4d,
    hillNear: 0x214f5c,
    cloud: 0xe8b982,
    accent: 0x5ce1e6,
    backdrop: ART.bgRiver,
    music: MUSIC.river,
    stars: true,
    fireflies: true,
  },
  blackforest: {
    sky: 0x0b161a,
    hillFar: 0x122628,
    hillNear: 0x1b3834,
    cloud: 0x244743,
    accent: 0x4de8b4,
    backdrop: ART.bgForest,
    music: MUSIC.forest,
    stars: true,
    fireflies: true,
    forestSilhouettes: true,
  },
  vault: {
    sky: 0x090b1a,
    hillFar: 0x131736,
    hillNear: 0x1d2350,
    cloud: 0x2e3b7a,
    accent: 0x5ce1e6,
    backdrop: ART.bgForest,
    music: MUSIC.forest,
    stars: true,
    grid: true,
  },
};

export function resolveTheme(name?: string): Theme {
  if (name && name in THEMES) return THEMES[name as ThemeName];
  return THEMES.meadow;
}
