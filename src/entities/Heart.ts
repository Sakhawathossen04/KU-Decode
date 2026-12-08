import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import { gameState } from '@/systems/GameState';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Healing Heart pickup (+1 life up to maxLives, or +25 score if full).
 */
export class Heart extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  collected = false;
  readonly itemId: string;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.heart);
    this.itemId = `heart:${Math.round(x)},${Math.round(y)}`;

    if (gameState.isCollected(this.itemId)) {
      this.collected = true;
      this.setVisible(false);
      this.setActive(false);
      return;
    }

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(DEPTH.items);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(18, 18);
    this.body.setOffset(3, 3);

    scene.groups.hearts.add(this);

    scene.tweens.add({
      targets: this,
      y: y - 4,
      scale: 1.08,
      duration: 680,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  collect(): boolean {
    if (this.collected) return false;
    this.collected = true;
    gameState.markCollected(this.itemId);
    this.body.enable = false;
    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({
      targets: this,
      y: this.y - 20,
      alpha: 0,
      scale: 1.6,
      duration: 240,
      onComplete: () => this.destroy(),
    });
    return true;
  }
}
