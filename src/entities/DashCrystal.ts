import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Floating energy orb that instantly refills Double Jump & Air Dash mid-air,
 * then regenerates after 2.5 seconds.
 */
export class DashCrystal extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  private coolingDown = false;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.dashRefill);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.items);

    this.body.setSize(22, 22);
    this.body.setOffset(1, 1);
    scene.groups.refills.add(this);

    scene.tweens.add({
      targets: this,
      angle: 360,
      duration: 4200,
      repeat: -1,
    });
  }

  canTrigger(): boolean {
    return !this.coolingDown;
  }

  trigger(): void {
    if (this.coolingDown) return;
    this.coolingDown = true;
    this.setAlpha(0.22);
    this.setScale(0.75);

    this.scene.time.delayedCall(2400, () => {
      if (!this.active) return;
      this.coolingDown = false;
      this.setAlpha(1);
      this.scene.tweens.add({
        targets: this,
        scale: 1,
        duration: 180,
        ease: 'Back.easeOut',
      });
    });
  }
}
