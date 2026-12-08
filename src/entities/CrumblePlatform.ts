import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * A fragile stone/wood bridge that shakes when stepped on, collapses after
 * ~550ms, and regenerates after ~2.4s.
 */
export class CrumblePlatform extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  private crumbleState: 'idle' | 'shaking' | 'broken' = 'idle';
  private baseX: number;
  private baseY: number;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y - 5, TEX.crumble);
    this.baseX = x;
    this.baseY = y - 5;

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.platforms);

    this.body.setSize(30, 14);
    this.body.setOffset(1, 2);
    scene.groups.crumblePlatforms.add(this);
  }

  triggerStep(): void {
    if (this.crumbleState !== 'idle') return;
    this.crumbleState = 'shaking';

    const shake = this.scene.tweens.add({
      targets: this,
      x: this.baseX + 2,
      duration: 55,
      yoyo: true,
      repeat: 9,
      onComplete: () => {
        if (!this.active) return;
        this.x = this.baseX;
        this.collapse();
      },
    });

    this.once('destroy', () => shake.stop());
  }

  private collapse(): void {
    this.crumbleState = 'broken';
    this.body.enable = false;
    this.scene.tweens.add({
      targets: this,
      y: this.baseY + 12,
      alpha: 0.14,
      duration: 160,
    });

    this.scene.time.delayedCall(2400, () => {
      if (!this.active) return;
      this.x = this.baseX;
      this.y = this.baseY;
      this.setAlpha(1);
      this.body.enable = true;
      this.body.updateFromGameObject();
      this.crumbleState = 'idle';
    });
  }
}

export const CRUMBLE_TILE_HEIGHT = GAME.TILE_SIZE;
