import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { audio } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { Enemy, type StompOutcome } from '@/entities/Enemy';
import { gameState } from '@/systems/GameState';
import type { GameScene } from '@/scenes/GameScene';

/**
 * 3-HP Mini-Boss guarding the Cipher Vault.
 *
 * Cycles between Vulnerable phases (cyan aura) and Crimson Shield phases
 * (pulsing red ring aura), escalating movement speed as HP drops.
 */
export interface SentinelOptions {
  name?: string;
  hp?: number;
}

export class Sentinel extends Enemy {
  readonly bossName: string;
  readonly maxHp: number;
  hp: number;

  private dir = -1;
  private shielded = false;
  private nextPhaseAt = 0;
  private hurtUntil = 0;
  private aura: Phaser.GameObjects.Arc;

  constructor(scene: GameScene, x: number, y: number, options: SentinelOptions = {}) {
    super(scene, x, y - 8, TEX.sentinel, 0);
    this.bossName = options.name ?? 'Vault Sentinel';
    this.maxHp = Math.max(1, Math.round(options.hp ?? 3));
    this.hp = this.maxHp;
    this.body.setSize(34, 38);
    this.body.setOffset(7, 9);
    this.speed = 82;
    this.points = 500;
    this.play('sentinel-idle');
    scene.groups.enemies.add(this);

    this.aura = scene.add
      .circle(this.x, this.y, 30, 0x5ce1e6, 0.1)
      .setStrokeStyle(2, 0x5ce1e6, 0.45)
      .setDepth(DEPTH.enemies - 1);

    gameState.setBoss({ name: this.bossName, hp: this.hp, maxHp: this.maxHp });
    this.nextPhaseAt = scene.time.now + 3400;

    this.once('destroy', () => {
      this.aura.destroy();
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

    this.aura.setPosition(this.x, this.y);
    const pulse = 1 + 0.08 * Math.sin(time * 0.012);
    this.aura.setScale(pulse);
    if (this.shielded) {
      this.aura.setFillStyle(0xff4d6d, 0.22).setStrokeStyle(2.5, 0xff4d6d, 0.92);
    } else {
      this.aura.setFillStyle(0x5ce1e6, 0.08).setStrokeStyle(1.5, 0x5ce1e6, 0.4);
    }

    if (this.body.blocked.left) this.dir = 1;
    if (this.body.blocked.right) this.dir = -1;

    const level = (this.scene as GameScene).level;
    if (level) {
      const aheadX = this.x + this.dir * (this.body.halfWidth + 6);
      const footY = this.body.bottom + 4;
      if (!level.isSolidAt(aheadX, footY)) this.dir *= -1;
    }

    const baseSpeed = this.hp === 1 ? 115 : this.hp === 2 ? 98 : this.speed;
    const mult = this.shielded ? 0.55 : time < this.hurtUntil ? 1.4 : 1;
    this.setVelocityX(this.dir * baseSpeed * mult);

    if (this.body.blocked.down && !this.shielded && time > this.hurtUntil && Math.floor(time / 1800) % 2 === 1) {
      if (Math.abs(this.body.velocity.y) < 5 && time % 1800 < 35) {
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
