import { audio } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { Enemy, type StompOutcome } from '@/entities/Enemy';
import { gameState } from '@/systems/GameState';
import type { GameScene } from '@/scenes/GameScene';

/**
 * 3-HP Mini-Boss guarding the Cipher Vault.
 *
 * Cycles between Vulnerable patrol/hop phases and a Crimson Shield phase.
 * Defeating it awards 500 points and unlocks any LaserGate on channel `"boss"`.
 */
export class Sentinel extends Enemy {
  readonly bossName = 'Vault Sentinel';
  readonly maxHp = 3;
  hp = 3;

  private dir = -1;
  private shielded = false;
  private nextPhaseAt = 0;
  private hurtUntil = 0;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y - 8, TEX.sentinel, 0);
    this.body.setSize(34, 38);
    this.body.setOffset(7, 9);
    this.speed = 82;
    this.points = 500;
    this.play('sentinel-idle');
    scene.groups.enemies.add(this);

    gameState.setBoss({ name: this.bossName, hp: this.hp, maxHp: this.maxHp });
    this.nextPhaseAt = scene.time.now + 3400;

    this.once('destroy', () => {
      gameState.setBoss(null);
    });
  }

  protected tick(time: number): void {
    if (time >= this.nextPhaseAt) {
      this.shielded = !this.shielded;
      this.nextPhaseAt = time + (this.shielded ? 1650 : 3200);
      if (this.shielded) {
        this.setTint(0xff4d6d);
      } else {
        this.clearTint();
      }
    }

    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;

    const level = (this.scene as GameScene).level;
    if (level) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 6);
      const footY = this.body.bottom + 4;
      if (!level.isSolidAt(aheadX, footY)) this.dir *= -1;
    }

    const mult = this.shielded ? 0.55 : time < this.hurtUntil ? 1.45 : 1;
    this.setVelocityX(this.dir * this.speed * mult);
    if (this.body.blocked.down && !this.shielded && time > this.hurtUntil && Math.floor(time / 1800) % 2 === 1) {
      // Occasional hop keeps the encounter dynamic.
      if (Math.abs(this.body.velocity.y) < 5 && (time % 1800) < 35) {
        this.setVelocityY(-340);
      }
    }
    this.setFlipX(this.dir > 0);
  }

  override onStomp(time: number): StompOutcome {
    if (this.shielded) {
      return 'shielded';
    }
    if (time < this.hurtUntil) {
      return 'damaged';
    }

    this.hp -= 1;
    this.hurtUntil = time + 450;
    audio.play('bossHit');
    gameState.setBoss(
      this.hp > 0 ? { name: this.bossName, hp: this.hp, maxHp: this.maxHp } : null,
    );

    if (this.hp <= 0) {
      bus.emit('switch:toggled', { channel: 'boss', active: true });
      bus.emit('toast', { text: 'Vault Sentinel defeated! Vault exit unlocked!' });
      this.kill();
      return 'killed';
    }

    this.setTint(0xffffff);
    this.scene.time.delayedCall(150, () => {
      if (this.active) this.shielded ? this.setTint(0xff4d6d) : this.clearTint();
    });
    return 'damaged';
  }
}
