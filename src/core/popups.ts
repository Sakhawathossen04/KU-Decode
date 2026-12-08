import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';

/**
 * Floating world-space feedback popup (`+10`, `+50`, `2x COMBO!`, `+1 HEART`).
 */
export function spawnPopup(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  color = '#ffd166',
  fontSize = 13,
): void {
  const label = scene.add
    .text(x, y, text, {
      fontFamily: GAME.MONO,
      fontSize: `${fontSize}px`,
      fontStyle: 'bold',
      color,
      stroke: '#09111a',
      strokeThickness: 4,
    })
    .setOrigin(0.5)
    .setDepth(DEPTH.effects + 2);

  scene.tweens.add({
    targets: label,
    y: y - 34,
    alpha: 0,
    scale: 1.12,
    duration: 650,
    ease: 'Quad.easeOut',
    onComplete: () => label.destroy(),
  });
}
