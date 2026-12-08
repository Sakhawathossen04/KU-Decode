import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { seededRandom } from '@/utils/math';
import type { Theme } from '@/types';

/**
 * Multi-layer atmospheric parallax backdrop:
 *  - optional pixel-art far horizon texture (`bg-*-far.png`), cleanly parallaxed
 *    without noisy mid-air prop overlays so foreground platforms stay crisp
 *  - twinkling starfield & subtle cyber grid for dark themes
 *  - rolling silhouettes & BlackForest pine canopy
 *  - drifting animated fireflies
 */
export function createBackground(scene: Phaser.Scene, theme: Theme, widthPx: number): void {
  scene.cameras.main.setBackgroundColor(theme.sky);

  if (theme.backdrop && scene.textures.exists(theme.backdrop)) {
    const backdrop = scene.add
      .tileSprite(0, 0, GAME.WIDTH, GAME.HEIGHT, theme.backdrop)
      .setOrigin(0)
      .setScrollFactor(0)
      .setAlpha(theme.stars ? 0.65 : 0.72)
      .setDepth(DEPTH.background);

    const onPreUpdate = () => {
      backdrop.tilePositionX = scene.cameras.main.scrollX * 0.08;
    };
    scene.events.on('preupdate', onPreUpdate);
    scene.events.once('shutdown', () => scene.events.off('preupdate', onPreUpdate));
  }

  const rand = seededRandom(42);

  if (theme.stars) {
    const stars = scene.add.graphics().setScrollFactor(0.05).setDepth(DEPTH.background + 2);
    const count = Math.min(120, Math.max(40, Math.round(widthPx / 32)));
    for (let i = 0; i < count; i++) {
      const sx = rand() * (widthPx * 0.2 + GAME.WIDTH);
      const sy = 24 + rand() * (GAME.HEIGHT * 0.56);
      const radius = rand() > 0.8 ? 1.7 : 1.05;
      stars.fillStyle(0xffffff, 0.25 + rand() * 0.5);
      stars.fillCircle(sx, sy, radius);
    }
  }

  if (theme.grid) {
    const grid = scene.add.graphics().setScrollFactor(0.15).setDepth(DEPTH.background + 3);
    grid.lineStyle(1, theme.accent, 0.14);
    const maxW = widthPx * 0.25 + GAME.WIDTH;
    for (let x = 0; x < maxW; x += 64) {
      grid.lineBetween(x, 0, x, GAME.HEIGHT);
    }
    for (let y = 64; y < GAME.HEIGHT; y += 64) {
      grid.lineBetween(0, y, maxW, y);
    }
  }

  // Soft celestial glow if no pixel-art backdrop already anchors the horizon.
  if (!theme.backdrop || !scene.textures.exists(theme.backdrop)) {
    const sun = scene.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(DEPTH.hills - 2);
    sun.fillStyle(theme.stars ? theme.accent : 0xffffff, 0.13);
    sun.fillCircle(GAME.WIDTH - 140, 112, 82);
    sun.fillStyle(theme.stars ? theme.accent : 0xffffff, 0.24);
    sun.fillCircle(GAME.WIDTH - 140, 112, 50);
  }

  const farWidth = widthPx * 0.25 + GAME.WIDTH;
  const far = scene.add.graphics().setScrollFactor(0.25).setDepth(DEPTH.hills);
  far.fillStyle(theme.hillFar, 0.85);
  for (let x = -80; x < farWidth + 200; x += 180) {
    far.fillEllipse(x, GAME.HEIGHT + 16, 340, 180);
  }

  if (theme.forestSilhouettes) {
    far.fillStyle(theme.hillFar, 0.92);
    for (let x = -20; x < farWidth + 140; x += 68) {
      const h = 75 + (x % 3) * 24;
      far.fillTriangle(x, GAME.HEIGHT - 145 - h, x - 26, GAME.HEIGHT - 60, x + 26, GAME.HEIGHT - 60);
    }
  }

  const nearWidth = widthPx * 0.45 + GAME.WIDTH;
  const near = scene.add
    .graphics()
    .setScrollFactor(0.45)
    .setDepth(DEPTH.hills + 1);
  near.fillStyle(theme.hillNear, 0.88);
  for (let x = 40; x < nearWidth + 200; x += 240) {
    near.fillEllipse(x, GAME.HEIGHT + 34, 420, 170);
  }

  if (theme.forestSilhouettes) {
    for (let x = 15; x < nearWidth + 160; x += 92) {
      const h = 85 + (x % 4) * 20;
      near.fillTriangle(x, GAME.HEIGHT - 96 - h, x - 34, GAME.HEIGHT, x + 34, GAME.HEIGHT);
    }
  }

  const cloudWidth = widthPx * 0.1 + GAME.WIDTH;
  const clouds = scene.add.graphics().setScrollFactor(0.1).setDepth(DEPTH.clouds);
  clouds.fillStyle(theme.cloud, theme.stars ? 0.34 : 0.65);
  let seed = 3;
  for (let x = 0; x < cloudWidth + 300; x += 260) {
    const y = 70 + ((seed = (seed * 7 + 5) % 11) / 11) * 110;
    clouds.fillEllipse(x, y, 150, 32);
    clouds.fillEllipse(x + 50, y - 12, 100, 28);
  }

  if (theme.fireflies) {
    const fireflyCount = Math.min(22, Math.max(10, Math.round(widthPx / 140)));
    for (let i = 0; i < fireflyCount; i++) {
      const fx = 60 + rand() * Math.max(GAME.WIDTH, widthPx);
      const fy = 120 + rand() * (GAME.HEIGHT - 170);
      const dot = scene.add
        .circle(fx, fy, 2.1, theme.accent, 0.72)
        .setDepth(DEPTH.clouds + 5);
      scene.tweens.add({
        targets: dot,
        y: fy - (12 + rand() * 18),
        alpha: 0.18,
        duration: 1400 + rand() * 1400,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
        delay: rand() * 1000,
      });
    }
  }
}
