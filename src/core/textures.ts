import Phaser from 'phaser';
import { seededRandom } from '@/utils/math';
import type { ThemeName } from '@/types';

/**
 * Procedural Canvas 2D pixel-art generator.
 *
 * All textures are generated deterministically at boot — zero external files
 * required, zero broken asset links, and cohesive palettes across all themes.
 */

export const TEX = {
  hero: 'hero',
  walker: 'walker',
  drone: 'drone',
  stalker: 'stalker',
  sentinel: 'sentinel',
  npc: 'npc',
  coin: 'coin',
  crystal: 'crystal',
  heart: 'heart',
  goal: 'goal',
  spring: 'spring',
  spike: 'spike',
  platform: 'platform',
  crumble: 'crumble',
  checkpointOff: 'checkpoint-off',
  checkpointOn: 'checkpoint-on',
  switchOff: 'switch-off',
  switchOn: 'switch-on',
  gate: 'gate',
  dashRefill: 'dash-refill',
  particle: 'particle',
  tileGrass: 'tile-grass',
  tileDirt: 'tile-dirt',
  tileOneway: 'tile-oneway',
} as const;

/** The hero sheet is 8 frames of 32×32, laid out left to right. */
export const HERO_FRAME_SIZE = 32;
export const HERO_FRAME_COUNT = 8;

type Ctx = CanvasRenderingContext2D;

interface TilePalette {
  topMain: string;
  topLight: string;
  dirtBase: string;
  dirtDark: string;
  onewayMain: string;
  onewayLight: string;
  rune?: string;
}

const TILE_PALETTES: Record<ThemeName, TilePalette> = {
  meadow: {
    topMain: '#4fae56',
    topLight: '#77dc7a',
    dirtBase: '#7a5230',
    dirtDark: '#5b3c21',
    onewayMain: '#c98a4b',
    onewayLight: '#edb36d',
  },
  cave: {
    topMain: '#5d6b9c',
    topLight: '#8596cf',
    dirtBase: '#333852',
    dirtDark: '#23273b',
    onewayMain: '#575f85',
    onewayLight: '#7c87ba',
  },
  dusk: {
    topMain: '#b85c6f',
    topLight: '#e3838d',
    dirtBase: '#4d3257',
    dirtDark: '#36213e',
    onewayMain: '#8c5578',
    onewayLight: '#bf7aa6',
  },
  river: {
    topMain: '#28828c',
    topLight: '#5ce1e6',
    dirtBase: '#1b2d3b',
    dirtDark: '#101d28',
    onewayMain: '#9e6a45',
    onewayLight: '#e8b982',
    rune: 'rgba(92, 225, 230, 0.28)',
  },
  blackforest: {
    topMain: '#1f7a62',
    topLight: '#4de8b4',
    dirtBase: '#1b2b2b',
    dirtDark: '#101c1d',
    onewayMain: '#2e5952',
    onewayLight: '#4de8b4',
    rune: 'rgba(77, 232, 180, 0.35)',
  },
  vault: {
    topMain: '#28648f',
    topLight: '#5ce1e6',
    dirtBase: '#192040',
    dirtDark: '#10152b',
    onewayMain: '#2b4778',
    onewayLight: '#5ce1e6',
    rune: 'rgba(92, 225, 230, 0.35)',
  },
};

export function themeTileKeys(theme?: ThemeName): {
  top: string;
  dirt: string;
  oneway: string;
} {
  const key = theme && theme in TILE_PALETTES ? theme : 'meadow';
  if (key === 'meadow') {
    return { top: TEX.tileGrass, dirt: TEX.tileDirt, oneway: TEX.tileOneway };
  }
  return {
    top: `tile-top-${key}`,
    dirt: `tile-dirt-${key}`,
    oneway: `tile-oneway-${key}`,
  };
}

function makeCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: Ctx) => void,
): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) return;
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  texture.refresh();
}

function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function circle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.closePath();
}

/* ------------------------------------------------------------------ tiles */

function drawDirt(ctx: Ctx, palette: TilePalette): void {
  ctx.fillStyle = palette.dirtBase;
  ctx.fillRect(0, 0, 32, 32);

  ctx.fillStyle = palette.dirtDark;
  ctx.fillRect(0, 21, 32, 11);

  const rand = seededRandom(7);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  for (let i = 0; i < 9; i++) {
    ctx.fillRect(Math.floor(rand() * 27), 9 + Math.floor(rand() * 20), 4, 2);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(Math.floor(rand() * 28), 4 + Math.floor(rand() * 16), 2, 2);
  }

  if (palette.rune) {
    ctx.fillStyle = palette.rune;
    ctx.fillRect(6, 14, 6, 1);
    ctx.fillRect(19, 23, 7, 1);
  }

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

function drawGrassTop(ctx: Ctx, palette: TilePalette): void {
  drawDirt(ctx, palette);

  ctx.fillStyle = palette.topMain;
  ctx.fillRect(0, 0, 32, 9);
  ctx.fillStyle = palette.topLight;
  ctx.fillRect(0, 0, 32, 3);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  ctx.fillRect(0, 9, 32, 2);

  ctx.fillStyle = palette.topMain;
  for (let i = 0; i < 4; i++) {
    const x = 3 + i * 8;
    ctx.fillRect(x, 9, 3, 3);
    ctx.fillRect(x + 1, 12, 1, 2);
  }
}

function drawOneway(ctx: Ctx, palette: TilePalette): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = palette.onewayMain;
  ctx.fillRect(0, 5, 32, 9);
  ctx.fillStyle = palette.onewayLight;
  ctx.fillRect(0, 5, 32, 3);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  ctx.fillRect(0, 12, 32, 2);
  ctx.fillRect(5, 14, 3, 4);
  ctx.fillRect(24, 14, 3, 4);
}

function drawSpike(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#272c38';
  ctx.fillRect(2, 26, 28, 6);
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#11161f';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.beginPath();
    ctx.moveTo(x, 26);
    ctx.lineTo(x + 3.5, 11);
    ctx.lineTo(x + 7, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#ff6b8b';
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.fillRect(x + 3, 13, 1, 4);
  }
}

function drawSpring(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#374151';
  ctx.fillRect(3, 27, 26, 5);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(9, 26);
  ctx.lineTo(23, 23);
  ctx.lineTo(9, 20);
  ctx.lineTo(23, 17);
  ctx.stroke();
  ctx.fillStyle = '#ef476f';
  rounded(ctx, 4, 10, 24, 8, 3);
  ctx.fill();
  ctx.fillStyle = '#ff9bb3';
  ctx.fillRect(6, 11, 20, 3);
}

function drawPlatform(ctx: Ctx): void {
  ctx.clearRect(0, 0, 96, 24);
  ctx.fillStyle = '#475569';
  rounded(ctx, 0, 2, 96, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(2, 3, 92, 4);
  ctx.fillStyle = '#4de8b4';
  ctx.fillRect(10, 9, 76, 3);
  ctx.fillStyle = '#1e293b';
  [10, 48, 86].forEach((x) => {
    circle(ctx, x, 11, 2.5);
    ctx.fill();
  });
}

function drawCrumble(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 18);
  ctx.fillStyle = '#6d513b';
  rounded(ctx, 1, 2, 30, 14, 3);
  ctx.fill();
  ctx.fillStyle = '#967052';
  ctx.fillRect(3, 3, 26, 4);
  ctx.strokeStyle = '#261a11';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(10, 2);
  ctx.lineTo(14, 9);
  ctx.lineTo(12, 16);
  ctx.moveTo(22, 3);
  ctx.lineTo(19, 10);
  ctx.stroke();
}

/* ------------------------------------------------------------------- items */

function drawCoin(ctx: Ctx): void {
  ctx.clearRect(0, 0, 24, 24);
  circle(ctx, 12, 12, 10);
  ctx.fillStyle = '#b8790a';
  ctx.fill();
  circle(ctx, 12, 12, 8);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  circle(ctx, 12, 12, 5.2);
  ctx.fillStyle = '#f2b632';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(9, 8, 3, Math.PI * 0.9, Math.PI * 1.7);
  ctx.strokeStyle = '#fff5cc';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#9c6205';
  ctx.fillRect(11, 7, 2, 10);
}

function drawCrystal(ctx: Ctx): void {
  ctx.clearRect(0, 0, 24, 24);
  ctx.fillStyle = 'rgba(77, 232, 180, 0.26)';
  circle(ctx, 12, 12, 11);
  ctx.fill();

  ctx.fillStyle = '#0ea5a3';
  ctx.beginPath();
  ctx.moveTo(12, 2);
  ctx.lineTo(20, 11);
  ctx.lineTo(12, 22);
  ctx.lineTo(4, 11);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#5eead4';
  ctx.beginPath();
  ctx.moveTo(12, 3);
  ctx.lineTo(18, 11);
  ctx.lineTo(12, 19);
  ctx.lineTo(7, 11);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(12, 5);
  ctx.lineTo(14, 10);
  ctx.lineTo(12, 12);
  ctx.lineTo(9, 10);
  ctx.closePath();
  ctx.fill();
}

function drawHeart(ctx: Ctx): void {
  ctx.clearRect(0, 0, 24, 24);
  ctx.fillStyle = 'rgba(255, 107, 139, 0.25)';
  circle(ctx, 12, 12, 11);
  ctx.fill();

  ctx.fillStyle = '#ef476f';
  ctx.beginPath();
  ctx.moveTo(12, 20);
  ctx.bezierCurveTo(3, 14, 3, 7, 7.5, 5.5);
  ctx.bezierCurveTo(10, 4.7, 12, 7.2, 12, 8.6);
  ctx.bezierCurveTo(12, 7.2, 14, 4.7, 16.5, 5.5);
  ctx.bezierCurveTo(21, 7, 21, 14, 12, 20);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ff9bb3';
  circle(ctx, 8.2, 8.5, 2);
  ctx.fill();
}

function drawDashRefill(ctx: Ctx): void {
  ctx.clearRect(0, 0, 24, 24);
  ctx.fillStyle = 'rgba(139, 92, 246, 0.25)';
  circle(ctx, 12, 12, 11);
  ctx.fill();

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(12, 3);
  ctx.lineTo(20, 12);
  ctx.lineTo(12, 21);
  ctx.lineTo(4, 12);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#e0f2fe';
  circle(ctx, 12, 12, 3.5);
  ctx.fill();
}

function drawGoal(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 96);
  // Base pedestal
  ctx.fillStyle = '#334155';
  rounded(ctx, 4, 88, 24, 8, 2);
  ctx.fill();

  // Glowing decryption beacon pole
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(13, 8, 6, 82);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(13, 8, 2, 82);

  // Beacon orb
  circle(ctx, 16, 8, 6);
  ctx.fillStyle = '#4de8b4';
  ctx.fill();
  circle(ctx, 16, 8, 3);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  // Animated-look banner flag
  ctx.fillStyle = '#4de8b4';
  ctx.beginPath();
  ctx.moveTo(19, 14);
  ctx.lineTo(31, 22);
  ctx.lineTo(19, 32);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#a7f3d0';
  ctx.beginPath();
  ctx.moveTo(19, 14);
  ctx.lineTo(26, 18);
  ctx.lineTo(19, 22);
  ctx.closePath();
  ctx.fill();
}

function drawCheckpoint(ctx: Ctx, active: boolean): void {
  ctx.clearRect(0, 0, 32, 48);
  ctx.fillStyle = '#334155';
  rounded(ctx, 6, 42, 20, 6, 2);
  ctx.fill();
  ctx.fillStyle = '#64748b';
  ctx.fillRect(14, 14, 4, 28);

  if (active) {
    ctx.fillStyle = 'rgba(77, 232, 180, 0.35)';
    circle(ctx, 16, 12, 11);
    ctx.fill();
    ctx.fillStyle = '#4de8b4';
    rounded(ctx, 9, 6, 14, 12, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    circle(ctx, 16, 12, 3.5);
    ctx.fill();
  } else {
    ctx.fillStyle = '#475569';
    rounded(ctx, 9, 6, 14, 12, 4);
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    circle(ctx, 16, 12, 2.5);
    ctx.fill();
  }
}

function drawSwitch(ctx: Ctx, active: boolean): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#334155';
  rounded(ctx, 3, 24, 26, 8, 2);
  ctx.fill();
  ctx.fillStyle = active ? '#4de8b4' : '#ef476f';
  const top = active ? 20 : 15;
  const height = active ? 5 : 10;
  rounded(ctx, 7, top, 18, height, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(9, top + 1, 14, 2);
}

function drawGate(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 64);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(4, 0, 24, 8);
  ctx.fillRect(4, 56, 24, 8);

  ctx.fillStyle = 'rgba(239, 71, 111, 0.32)';
  ctx.fillRect(7, 8, 18, 48);
  ctx.fillStyle = '#ef476f';
  ctx.fillRect(11, 8, 10, 48);
  ctx.fillStyle = '#ffd6e0';
  ctx.fillRect(15, 8, 2, 48);
}

/* --------------------------------------------------------------- characters */

function drawNpc(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.strokeStyle = '#9fb4cc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(16, 7);
  ctx.lineTo(16, 2);
  ctx.stroke();
  circle(ctx, 16, 3, 2.2);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  ctx.fillStyle = '#5aa9f2';
  rounded(ctx, 7, 7, 18, 20, 7);
  ctx.fill();
  ctx.fillStyle = '#8ac6ff';
  rounded(ctx, 9, 8, 14, 8, 5);
  ctx.fill();
  ctx.fillStyle = '#122030';
  rounded(ctx, 9, 14, 14, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#7ef2d0';
  circle(ctx, 13, 17, 1.8);
  ctx.fill();
  circle(ctx, 19, 17, 1.8);
  ctx.fill();
  ctx.fillStyle = '#2f5f8f';
  rounded(ctx, 8, 26, 6, 4, 2);
  ctx.fill();
  rounded(ctx, 18, 26, 6, 4, 2);
  ctx.fill();
}

function drawWalker(ctx: Ctx): void {
  ctx.clearRect(0, 0, 64, 32);
  const frame = (ox: number, squash: number, footShift: number) => {
    const h = 18 + squash;
    const top = 30 - h;
    ctx.fillStyle = '#8f5cf7';
    rounded(ctx, ox + 6, top, 20, h, 8);
    ctx.fill();
    ctx.fillStyle = '#b58bff';
    rounded(ctx, ox + 8, top + 2, 16, 7, 5);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    circle(ctx, ox + 12, top + 8, 3);
    ctx.fill();
    circle(ctx, ox + 20, top + 8, 3);
    ctx.fill();
    ctx.fillStyle = '#241a12';
    circle(ctx, ox + 12.8, top + 8.4, 1.4);
    ctx.fill();
    circle(ctx, ox + 20.8, top + 8.4, 1.4);
    ctx.fill();

    ctx.fillStyle = '#4a2f99';
    rounded(ctx, ox + 7 + footShift, 27, 7, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 18 - footShift, 27, 7, 4, 2);
    ctx.fill();
  };
  frame(0, 0, 1);
  frame(32, 2, -1);
}

function drawDrone(ctx: Ctx): void {
  ctx.clearRect(0, 0, 64, 32);
  const frame = (ox: number, wingY: number) => {
    // Wings
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(ox + 8, 16);
    ctx.lineTo(ox + 2, wingY);
    ctx.lineTo(ox + 12, 13);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(ox + 24, 16);
    ctx.lineTo(ox + 30, wingY);
    ctx.lineTo(ox + 20, 13);
    ctx.closePath();
    ctx.fill();

    // Core
    ctx.fillStyle = '#0f172a';
    circle(ctx, ox + 16, 17, 9);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Glowing eye
    ctx.fillStyle = '#ff6b8b';
    circle(ctx, ox + 16, 17, 3.5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    circle(ctx, ox + 17, 16, 1.2);
    ctx.fill();
  };
  frame(0, 7);
  frame(32, 22);
}

function drawStalker(ctx: Ctx): void {
  ctx.clearRect(0, 0, 64, 32);
  const frame = (ox: number, stride: number) => {
    // Dark forest prowler silhouette
    ctx.fillStyle = '#1e293b';
    rounded(ctx, ox + 4, 11, 24, 15, 5);
    ctx.fill();
    // Ears / spikes
    ctx.fillStyle = '#ef476f';
    ctx.beginPath();
    ctx.moveTo(ox + 7, 12);
    ctx.lineTo(ox + 10, 5);
    ctx.lineTo(ox + 13, 12);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(ox + 19, 12);
    ctx.lineTo(ox + 22, 5);
    ctx.lineTo(ox + 25, 12);
    ctx.closePath();
    ctx.fill();

    // Glowing eyes
    ctx.fillStyle = '#ff4d6d';
    ctx.fillRect(ox + 10, 16, 4, 3);
    ctx.fillRect(ox + 18, 16, 4, 3);

    // Legs
    ctx.fillStyle = '#0f172a';
    rounded(ctx, ox + 6 + stride, 25, 6, 5, 2);
    ctx.fill();
    rounded(ctx, ox + 20 - stride, 25, 6, 5, 2);
    ctx.fill();
  };
  frame(0, 2);
  frame(32, -2);
}

function drawSentinel(ctx: Ctx): void {
  ctx.clearRect(0, 0, 96, 48);
  const frame = (ox: number, pulse: number) => {
    // Imposing 48x48 Vault Warden
    ctx.fillStyle = '#1e1b4b';
    rounded(ctx, ox + 6, 8 - pulse, 36, 36, 9);
    ctx.fill();

    ctx.strokeStyle = '#5ce1e6';
    ctx.lineWidth = 2;
    rounded(ctx, ox + 6, 8 - pulse, 36, 36, 9);
    ctx.stroke();

    // Crown crest
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(ox + 14, 9 - pulse);
    ctx.lineTo(ox + 18, 2 - pulse);
    ctx.lineTo(ox + 24, 7 - pulse);
    ctx.lineTo(ox + 30, 2 - pulse);
    ctx.lineTo(ox + 34, 9 - pulse);
    ctx.closePath();
    ctx.fill();

    // Visor
    ctx.fillStyle = '#090b1a';
    rounded(ctx, ox + 12, 18 - pulse, 24, 11, 4);
    ctx.fill();
    ctx.fillStyle = '#ff4d6d';
    circle(ctx, ox + 19, 23 - pulse, 3.2);
    ctx.fill();
    circle(ctx, ox + 29, 23 - pulse, 3.2);
    ctx.fill();

    // Base treads
    ctx.fillStyle = '#312e81';
    rounded(ctx, ox + 8, 41, 12, 6, 2);
    ctx.fill();
    rounded(ctx, ox + 28, 41, 12, 6, 2);
    ctx.fill();
  };
  frame(0, 0);
  frame(48, 2);
}

function drawHero(ctx: Ctx): void {
  const ink = '#1b1410';
  const body = '#f7a83c';
  const bodyDark = '#d9842a';
  const scarf = '#ef476f';
  const scarfLight = '#ff85a1';
  const shoe = '#242936';

  const drawFrame = (index: number) => {
    const ox = index * HERO_FRAME_SIZE;
    ctx.save();
    ctx.clearRect(ox, 0, 32, 32);

    const isRun = index >= 1 && index <= 4;
    const phase = isRun ? index - 1 : 0;
    const bob = isRun && phase % 2 === 1 ? 1 : 0;
    const hurt = index === 7;

    let footA = 26;
    let footB = 26;
    let offA = -6;
    let offB = 2;

    if (isRun) {
      const swing = [0, 2, 0, -2][phase] ?? 0;
      const lift = [0, 1, 0, 1][phase] ?? 0;
      offA = -6 + swing;
      offB = 2 - swing;
      footA = 26 - lift;
      footB = 26 - (1 - lift);
    } else if (index === 5) {
      footA = 24;
      footB = 24;
      offA = -5;
      offB = 1;
    } else if (index === 6) {
      offA = -8;
      offB = 4;
    } else if (hurt) {
      footA = 25;
      footB = 25;
      offA = -8;
      offB = 4;
    }

    // Trailing scarf flutter behind hero
    const tailDrop = isRun ? (phase % 2 === 0 ? 1 : -1) : index === 5 ? 3 : 0;
    ctx.fillStyle = scarf;
    rounded(ctx, ox + 3, 17 + bob + tailDrop, 7, 4, 2);
    ctx.fill();

    // Shoes
    ctx.fillStyle = shoe;
    rounded(ctx, ox + 16 + offA, footA, 6, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 16 + offB, footB, 6, 4, 2);
    ctx.fill();

    // Body
    ctx.fillStyle = body;
    rounded(ctx, ox + 8, 7 + bob, 16, 20, 7);
    ctx.fill();
    ctx.fillStyle = bodyDark;
    rounded(ctx, ox + 8, 21 + bob, 16, 6, 5);
    ctx.fill();

    // Scarf collar + highlight
    ctx.fillStyle = scarf;
    rounded(ctx, ox + 8, 16 + bob, 16, 4, 2);
    ctx.fill();
    ctx.fillStyle = scarfLight;
    ctx.fillRect(ox + 10, 16 + bob, 12, 1.5);

    // Eyes
    ctx.fillStyle = '#ffffff';
    circle(ctx, ox + 13, 12.5 + bob, 2.9);
    ctx.fill();
    circle(ctx, ox + 20, 12.5 + bob, 2.9);
    ctx.fill();

    if (hurt) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      [13, 20].forEach((x) => {
        ctx.beginPath();
        ctx.moveTo(ox + x - 1.6, 11 + bob);
        ctx.lineTo(ox + x + 1.6, 14.2 + bob);
        ctx.moveTo(ox + x + 1.6, 11 + bob);
        ctx.lineTo(ox + x - 1.6, 14.2 + bob);
        ctx.stroke();
      });
    } else {
      ctx.fillStyle = ink;
      circle(ctx, ox + 14, 13.2 + bob, 1.35);
      ctx.fill();
      circle(ctx, ox + 21, 13.2 + bob, 1.35);
      ctx.fill();
    }

    // Arms
    ctx.fillStyle = body;
    if (index === 5) {
      rounded(ctx, ox + 5, 10 + bob, 4, 8, 2);
      ctx.fill();
    } else {
      rounded(ctx, ox + 5, 15 + bob, 4, 7, 2);
      ctx.fill();
      rounded(ctx, ox + 23, 15 + bob, 4, 7, 2);
      ctx.fill();
    }

    // Crisp outline
    ctx.strokeStyle = 'rgba(27, 20, 16, 0.72)';
    ctx.lineWidth = 1.1;
    rounded(ctx, ox + 8, 7 + bob, 16, 20, 7);
    ctx.stroke();

    ctx.restore();
  };

  for (let i = 0; i < HERO_FRAME_COUNT; i++) drawFrame(i);
}

/* ------------------------------------------------------------------- entry */

export function createGameTextures(scene: Phaser.Scene): void {
  makeCanvas(scene, TEX.tileDirt, 32, 32, (ctx) => drawDirt(ctx, TILE_PALETTES.meadow));
  makeCanvas(scene, TEX.tileGrass, 32, 32, (ctx) => drawGrassTop(ctx, TILE_PALETTES.meadow));
  makeCanvas(scene, TEX.tileOneway, 32, 32, (ctx) => drawOneway(ctx, TILE_PALETTES.meadow));

  // Generate cohesive themed tiles for all non-meadow themes.
  (['cave', 'dusk', 'river', 'blackforest', 'vault'] as ThemeName[]).forEach((name) => {
    const palette = TILE_PALETTES[name];
    const keys = themeTileKeys(name);
    makeCanvas(scene, keys.dirt, 32, 32, (ctx) => drawDirt(ctx, palette));
    makeCanvas(scene, keys.top, 32, 32, (ctx) => drawGrassTop(ctx, palette));
    makeCanvas(scene, keys.oneway, 32, 32, (ctx) => drawOneway(ctx, palette));
  });

  makeCanvas(scene, TEX.spike, 32, 32, drawSpike);
  makeCanvas(scene, TEX.spring, 32, 32, drawSpring);
  makeCanvas(scene, TEX.platform, 96, 24, drawPlatform);
  makeCanvas(scene, TEX.crumble, 32, 18, drawCrumble);
  makeCanvas(scene, TEX.coin, 24, 24, drawCoin);
  makeCanvas(scene, TEX.crystal, 24, 24, drawCrystal);
  makeCanvas(scene, TEX.heart, 24, 24, drawHeart);
  makeCanvas(scene, TEX.dashRefill, 24, 24, drawDashRefill);
  makeCanvas(scene, TEX.goal, 32, 96, drawGoal);
  makeCanvas(scene, TEX.checkpointOff, 32, 48, (ctx) => drawCheckpoint(ctx, false));
  makeCanvas(scene, TEX.checkpointOn, 32, 48, (ctx) => drawCheckpoint(ctx, true));
  makeCanvas(scene, TEX.switchOff, 32, 32, (ctx) => drawSwitch(ctx, false));
  makeCanvas(scene, TEX.switchOn, 32, 32, (ctx) => drawSwitch(ctx, true));
  makeCanvas(scene, TEX.gate, 32, 64, drawGate);
  makeCanvas(scene, TEX.npc, 32, 32, drawNpc);
  makeCanvas(scene, TEX.walker, 64, 32, drawWalker);
  makeCanvas(scene, TEX.drone, 64, 32, drawDrone);
  makeCanvas(scene, TEX.stalker, 64, 32, drawStalker);
  makeCanvas(scene, TEX.sentinel, 96, 48, drawSentinel);
  makeCanvas(scene, TEX.particle, 8, 8, (ctx) => {
    circle(ctx, 4, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  });

  makeCanvas(scene, TEX.hero, HERO_FRAME_SIZE * HERO_FRAME_COUNT, HERO_FRAME_SIZE, (ctx) => {
    drawHero(ctx);
  });
  addStripFrames(scene, TEX.hero, HERO_FRAME_COUNT, HERO_FRAME_SIZE, HERO_FRAME_SIZE);
  addStripFrames(scene, TEX.walker, 2, 32, 32);
  addStripFrames(scene, TEX.drone, 2, 32, 32);
  addStripFrames(scene, TEX.stalker, 2, 32, 32);
  addStripFrames(scene, TEX.sentinel, 2, 48, 48);
}

function addStripFrames(
  scene: Phaser.Scene,
  key: string,
  count: number,
  width: number,
  height: number,
): void {
  const texture = scene.textures.get(key);
  if (texture.frameTotal > 1) return;
  for (let i = 0; i < count; i++) {
    texture.add(i, 0, i * width, 0, width, height);
  }
}
