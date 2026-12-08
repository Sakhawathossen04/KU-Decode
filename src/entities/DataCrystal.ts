import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import { gameState } from '@/systems/GameState';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Rare Data Crystal collectible (3 per stage, 50 bonus pts each).
 * Persists per-level crystal counts across runs in SaveManager.
 */
export class DataCrystal extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  collected = false;
  readonly itemId: string;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.crystal);
    this.itemId = `crystal:${Math.round(x)},${Math.round(y)}`;

    if (gameState.isCollected(this.itemId)) {
      this.collected = true;
      this.setVisible(false);
      this.setActive(false);
      return;
    }

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(DEPTH.items + 1);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(20, 20);
    this.body.setOffset(2, 2);

    scene.groups.crystals.add(this);

    scene.tweens.add({
      targets: this,
      y: y - 6,
      scale: 1.1,
      duration: 850,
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
      y: this.y - 24,
      alpha: 0,
      scale: 1.9,
      duration: 280,
      onComplete: () => this.destroy(),
    });
    return true;
  }
}
