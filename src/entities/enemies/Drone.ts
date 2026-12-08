import { GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Aerial cyber-drone that hovers in a sinusoidal flight path across a patrol
 * span and turns at walls or span limits.
 */
export class Drone extends Enemy {
  private dir = -1;
  private anchorX: number;
  private anchorY: number;
  private maxOffsetPx: number;
  private phaseOffset: number;

  constructor(scene: GameScene, x: number, y: number, rangeTiles = 4) {
    super(scene, x, y, TEX.drone, 0);
    this.anchorX = x;
    this.anchorY = y;
    this.maxOffsetPx = Math.max(1.5, rangeTiles) * GAME.TILE_SIZE;
    this.phaseOffset = (x % 300) * 0.02;

    this.points = 150;
    this.speed = 78;
    this.body.setSize(22, 20);
    this.body.setOffset(5, 7);
    this.play('drone-fly');

    scene.groups.enemies.add(this);
    // Must disable gravity *after* joining the enemies group because the group
    // sets default body properties when an entity is added.
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
  }

  protected tick(time: number): void {
    if (this.body.blocked.left || this.x <= this.anchorX - this.maxOffsetPx) this.dir = 1;
    if (this.body.blocked.right || this.x >= this.anchorX + this.maxOffsetPx) this.dir = -1;

    const hoverVy = Math.cos(time * 0.004 + this.phaseOffset) * 44;
    this.setVelocity(this.dir * this.speed, hoverVy);
    this.setFlipX(this.dir > 0);
  }
}
