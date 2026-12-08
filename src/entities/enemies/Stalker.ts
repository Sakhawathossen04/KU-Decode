import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Shadow prowler of the BlackForest. Patrols ledges calmly until the player
 * enters line-of-sight on the same elevation, then lunges aggressively.
 */
export class Stalker extends Enemy {
  private dir = -1;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.stalker, 0);
    this.body.setSize(24, 24);
    this.body.setOffset(4, 7);
    this.speed = 68;
    this.points = 200;
    this.play('stalker-run');
    scene.groups.enemies.add(this);
  }

  protected tick(): void {
    const game = this.scene as GameScene;
    const player = game.player;

    let moveSpeed = this.speed;
    let chasing = false;

    if (player && !player.dead) {
      const dx = player.x - this.x;
      const dy = Math.abs(player.y - this.y);
      if (Math.abs(dx) < 230 && dy < 54) {
        chasing = true;
        this.dir = dx >= 0 ? 1 : -1;
        moveSpeed = 158;
      }
    }

    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;

    const level = game.level;
    if (level) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 5);
      const footY = this.body.bottom + 4;
      if (!level.isSolidAt(aheadX, footY)) {
        if (chasing) {
          this.setVelocityX(0);
          this.setTint(0xff6b8b);
          this.setFlipX(this.dir > 0);
          return;
        }
        this.dir *= -1;
      }
    }

    if (chasing) this.setTint(0xff6b8b);
    else this.clearTint();

    this.setVelocityX(this.dir * moveSpeed);
    this.setFlipX(this.dir > 0);
  }
}
