/**
 * Central manifest of clean pixel-art backdrops, ferry art, music loops, and
 * single-cue sound effects adopted cleanly for Decodify.
 */

export const ART = {
  ferryArt: 'ferry-art',
  bgVillage: 'bg-village-far',
  bgRiver: 'bg-river-far',
  bgForest: 'bg-forest-far',
} as const;

export const IMAGES: Array<{ key: string; path: string }> = [
  { key: ART.ferryArt, path: 'assets/ferry.png' },
  { key: ART.bgVillage, path: 'assets/bg-village-far.png' },
  { key: ART.bgRiver, path: 'assets/bg-river-far.png' },
  { key: ART.bgForest, path: 'assets/bg-forest-far.png' },
];

export const MUSIC = {
  title: 'music-title',
  village: 'music-village',
  river: 'music-river',
  bazaar: 'music-bazaar',
  forest: 'music-forest',
  home: 'music-home',
} as const;

export const SFX = {
  jump: 'sfx-jump',
  land: 'sfx-land',
  spring: 'sfx-spring',
  coin: 'sfx-coin',
  crystal: 'sfx-mishti',
  hurt: 'sfx-hurt',
  gameover: 'sfx-gameover',
  victory: 'sfx-victory',
  ui: 'sfx-ui-click',
  signal: 'sfx-signal',
  dockBell: 'sfx-dock-bell',
  ferryDepart: 'sfx-ferry-depart',
  ferryArrive: 'sfx-ferry-arrive',
  ferryLastcall: 'sfx-ferry-lastcall',
  ferryHorn: 'sfx-ferry-horn',
} as const;

export const AUDIO_FILES: Array<{ key: string; path: string }> = [
  { key: MUSIC.title, path: 'audio/music-title.ogg' },
  { key: MUSIC.village, path: 'audio/music-village.ogg' },
  { key: MUSIC.river, path: 'audio/music-river.ogg' },
  { key: MUSIC.bazaar, path: 'audio/music-bazaar.ogg' },
  { key: MUSIC.forest, path: 'audio/music-forest.ogg' },
  { key: MUSIC.home, path: 'audio/music-home.ogg' },
  { key: SFX.jump, path: 'audio/sfx-jump.ogg' },
  { key: SFX.land, path: 'audio/sfx-land.ogg' },
  { key: SFX.spring, path: 'audio/sfx-spring.ogg' },
  { key: SFX.coin, path: 'audio/sfx-coin.ogg' },
  { key: SFX.crystal, path: 'audio/sfx-mishti.ogg' },
  { key: SFX.hurt, path: 'audio/sfx-hurt.ogg' },
  { key: SFX.gameover, path: 'audio/sfx-gameover.ogg' },
  { key: SFX.victory, path: 'audio/sfx-victory.ogg' },
  { key: SFX.ui, path: 'audio/sfx-ui-click.ogg' },
  { key: SFX.signal, path: 'audio/sfx-signal.ogg' },
  { key: SFX.dockBell, path: 'audio/sfx-dock-bell.ogg' },
  { key: SFX.ferryDepart, path: 'audio/sfx-ferry-depart.ogg' },
  { key: SFX.ferryArrive, path: 'audio/sfx-ferry-arrive.ogg' },
  { key: SFX.ferryLastcall, path: 'audio/sfx-ferry-lastcall.ogg' },
  { key: SFX.ferryHorn, path: 'audio/sfx-ferry-horn.ogg' },
];
