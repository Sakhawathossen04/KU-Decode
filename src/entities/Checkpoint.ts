import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { audio } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { gameState } from '@/systems/GameState';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Mid-level Checkpoint Beacon. Touching it saves respawn coordinates in
 * GameState for the active run so death returns you here instead of start.
 */
export class Checkpoint extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  private activated = false;

  constructor(scene: GameScene, x: number, y: number) {
    const spawnY = y + GAME.TILE_SIZE / 2;
    super(scene, x, spawnY, TEX.checkpointOff);
    this.setOrigin(0.5, 1);
    this.setDepth(DEPTH.items);

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.body.setSize(28, 44);
    this.body.setOffset(2, 4);
    scene.groups.checkpoints.add(this);

    const existing = gameState.checkpoint;
    if (existing && Math.abs(existing.x - this.x) < 4 && Math.abs(existing.y - (y - 6)) < 18) {
      this.activated = true;
      this.setTexture(TEX.checkpointOn);
    }
  }

  activate(): boolean {
    if (this.activated) return false;
    this.activated = true;
    this.setTexture(TEX.checkpointOn);
    audio.play('checkpoint');
    gameState.setCheckpoint(this.x, this.y - 20);
    bus.emit('toast', { text: 'Checkpoint reached!' });

    this.scene.tweens.add({
      targets: this,
      scaleY: 1.18,
      scaleX: 1.12,
      duration: 140,
      yoyo: true,
    });
    return true;
  }
}
