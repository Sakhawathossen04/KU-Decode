import type { Theme, ThemeName } from '@/types';

/**
 * Visual themes. A level picks one with `"theme": "blackforest"`.
 *
 * Colours are plain numbers so you can pass them straight to Phaser.
 * Each theme also drives parallax effects and matching terrain tile palettes.
 */
export const THEMES: Record<ThemeName, Theme> = {
  meadow: {
    sky: 0x7dc4e8,
    hillFar: 0x9fd39a,
    hillNear: 0x6fb56a,
    cloud: 0xf6fbff,
    accent: 0x3f8f4a,
  },
  cave: {
    sky: 0x16192b,
    hillFar: 0x252842,
    hillNear: 0x343859,
    cloud: 0x464a70,
    accent: 0x8f7bd8,
    stars: true,
  },
  dusk: {
    sky: 0x33224e,
    hillFar: 0x52376b,
    hillNear: 0x6f4375,
    cloud: 0xf0b8a8,
    accent: 0xe38f5c,
    stars: true,
    fireflies: true,
  },
  blackforest: {
    sky: 0x0b161a,
    hillFar: 0x122628,
    hillNear: 0x1b3834,
    cloud: 0x244743,
    accent: 0x4de8b4,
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
    stars: true,
    grid: true,
  },
};

export function resolveTheme(name?: string): Theme {
  if (name && name in THEMES) return THEMES[name as ThemeName];
  return THEMES.meadow;
}
