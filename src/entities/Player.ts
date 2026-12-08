import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TUNING } from '@/config/physics';
import { audio } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { approach } from '@/utils/math';
import type { PlayerSpec } from '@/content/player';

export const PLAYER_ANIM = {
  idle: 'player-idle',
  run: 'player-run',
  jump: 'player-jump',
  fall: 'player-fall',
  hurt: 'player-hurt',
} as const;

/**
 * Character controller with acceleration, variable-height jumping, coyote time,
 * jump buffering, wall-slide & wall-jump, one-way platform drop-through (`S`/`↓`),
 * air dash (`Shift`/`X`/`K`), dust particles, and squash-and-stretch game feel.
 */
export class Player extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  readonly spec: PlayerSpec;
  dead = false;

  private coyote = 0;
  private buffer = 0;
  private wallCoyote = 0;
  private wallDir = 0;
  private nextSlideSparkAt = 0;

  private jumpCutDone = true;
  private invulnUntil = 0;
  private facing = 1;

  private dashReady = true;
  private dashUntil = 0;
  private dashDir = 1;
  private dashCooldownAt = 0;
  private nextAfterimageAt = 0;

  private dropThroughUntil = 0;
  private wasOnGround = false;
  private prevVy = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, spec: PlayerSpec) {
    super(scene, x, y, spec.texture, spec.anims.idle[0] ?? 0);
    this.spec = spec;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(DEPTH.player);
    this.body.setSize(spec.body.width, spec.body.height);
    this.body.setOffset(spec.body.offsetX, spec.body.offsetY);
    this.body.setCollideWorldBounds(false);
    this.play(PLAYER_ANIM.idle);

    bus.emit('dash:changed', { ready: this.dashReady });
  }

  /** Facing direction: 1 = right, -1 = left. */
  get direction(): number {
    return this.facing;
  }

  get isDashing(): boolean {
    return this.scene.time.now < this.dashUntil;
  }

  isInvulnerable(time: number): boolean {
    return time < this.invulnUntil;
  }

  isDropThroughActive(time: number): boolean {
    return time < this.dropThroughUntil;
  }

  override update(time: number, delta: number): void {
    if (this.dead) return;

    const dt = Math.min(delta, 40) / 1000;
    const onGround = this.body.blocked.down;

    this.body.setMaxVelocity(Math.max(TUNING.maxRun * 2.2, TUNING.dashSpeed), TUNING.maxFall);

    // Landing feedback, combo reset, & ability refill.
    if (onGround && !this.wasOnGround) {
      gameState.resetCombo();
      if (this.prevVy > 180) {
        this.squash(1.22, 0.8);
        this.spawnDust(this.x, this.body.bottom, 0xdbe7ff, 4);
        audio.play('land');
      }
    }
    if (onGround) {
      this.refillAbilities(false);
      this.wallCoyote = 0;
    }

    // --- coyote time + jump buffer -------------------------------------
    this.coyote = onGround ? TUNING.coyoteMs : Math.max(0, this.coyote - delta);
    if (input.consumeJump()) this.buffer = TUNING.jumpBufferMs;
    else this.buffer = Math.max(0, this.buffer - delta);

    // --- drop-through on one-way platforms -----------------------------
    if (onGround && input.down && time >= this.dropThroughUntil) {
      this.dropThroughUntil = time + 200;
      this.y += 2;
      this.body.setVelocityY(Math.max(this.body.velocity.y, 95));
    }

    // --- dash trigger --------------------------------------------------
    if (input.consumeDash() && this.dashReady && time >= this.dashCooldownAt) {
      const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      this.dashDir = moveDir !== 0 ? moveDir : this.facing;
      this.facing = this.dashDir;
      this.setFlipX(this.dashDir < 0);
      this.setDashReady(false);
      this.dashUntil = time + TUNING.dashMs;
      this.dashCooldownAt = time + TUNING.dashMs + TUNING.dashCooldownMs;
      this.nextAfterimageAt = time;
      this.body.setAllowGravity(false);
      this.body.setVelocity(this.dashDir * TUNING.dashSpeed, 0);
      this.squash(1.25, 0.78);
      this.spawnDust(this.x, this.y, 0x4de8b4, 6);
      audio.play('dash');
    }

    // --- active dash state ---------------------------------------------
    if (time < this.dashUntil) {
      this.body.setAllowGravity(false);
      this.body.setVelocity(this.dashDir * TUNING.dashSpeed, 0);
      if (time >= this.nextAfterimageAt) {
        this.spawnAfterimage();
        this.nextAfterimageAt = time + 34;
      }
      if (this.buffer > 0 && (this.coyote > 0 || this.tryAirJump())) {
        this.endDash();
        this.buffer = 0;
        this.coyote = 0;
        this.jumpCutDone = false;
      }
      this.prevVy = this.body.velocity.y;
      this.wasOnGround = onGround;
      return;
    } else if (!this.body.allowGravity) {
      this.endDash();
    }

    // --- horizontal movement -------------------------------------------
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const target = dir * TUNING.maxRun;
    const accel = onGround ? (dir !== 0 ? TUNING.runAccel : TUNING.runDecel) : TUNING.airAccel;
    this.body.setVelocityX(approach(this.body.velocity.x, target, accel * dt));

    if (dir !== 0) {
      this.facing = dir;
      this.setFlipX(dir < 0);
    }

    // --- wall slide detection ------------------------------------------
    const pressingLeftWall = !onGround && this.body.blocked.left && input.left;
    const pressingRightWall = !onGround && this.body.blocked.right && input.right;
    if (pressingLeftWall || pressingRightWall) {
      this.wallDir = pressingLeftWall ? -1 : 1;
      this.wallCoyote = 115;
      if (this.body.velocity.y > TUNING.wallSlideSpeed) {
        this.body.setVelocityY(TUNING.wallSlideSpeed);
        if (time >= this.nextSlideSparkAt) {
          this.nextSlideSparkAt = time + 95;
          const wallX = this.wallDir < 0 ? this.body.left : this.body.right;
          this.spawnDust(wallX, this.y, 0xa7f3d0, 2);
        }
      }
    } else {
      this.wallCoyote = Math.max(0, this.wallCoyote - delta);
    }

    // --- jump (ground/coyote -> wall-jump -> double-jump) --------------
    if (this.buffer > 0) {
      if (this.coyote > 0) {
        this.body.setVelocityY(-TUNING.jumpVelocity);
        this.buffer = 0;
        this.coyote = 0;
        this.jumpCutDone = false;
        this.squash(0.84, 1.18);
        this.spawnDust(this.x, this.body.bottom, 0xdbe7ff, 4);
        audio.play('jump');
      } else if (this.wallCoyote > 0 && this.wallDir !== 0) {
        const pushDir = -this.wallDir;
        this.body.setVelocity(pushDir * TUNING.wallJumpX, -TUNING.wallJumpY);
        this.facing = pushDir;
        this.setFlipX(pushDir < 0);
        this.buffer = 0;
        this.wallCoyote = 0;
        this.jumpCutDone = false;
        this.squash(0.84, 1.18);
        this.spawnDust(this.x, this.y, 0x7ef2d0, 5);
        audio.play('wallJump');
      } else if (this.tryAirJump()) {
        this.buffer = 0;
        this.jumpCutDone = false;
        this.squash(0.86, 1.15);
        this.spawnDust(this.x, this.body.bottom, 0x7ef2d0, 6);
        audio.play('doubleJump');
      }
    }

    // Release early => shorter hop.
    if (!input.jumpHeld && !this.jumpCutDone && this.body.velocity.y < 0) {
      this.body.setVelocityY(this.body.velocity.y * TUNING.jumpCut);
      this.jumpCutDone = true;
    }

    // --- animation -------------------------------------------------------
    const vx = Math.abs(this.body.velocity.x);
    if (!onGround) {
      this.play(this.body.velocity.y < 0 ? PLAYER_ANIM.jump : PLAYER_ANIM.fall, true);
    } else if (vx > 18) {
      this.play(PLAYER_ANIM.run, true);
    } else {
      this.play(PLAYER_ANIM.idle, true);
    }

    // --- invulnerability blink -------------------------------------------
    this.setAlpha(this.isInvulnerable(time) ? 0.45 + 0.25 * Math.sin(time / 55) : 1);

    this.prevVy = this.body.velocity.y;
    this.wasOnGround = onGround;
  }

  /** Refill air jump & dash (called on landing, stomp, spring, or refill crystal). */
  refillAbilities(withSparkle = true): void {
    this.setDashReady(true);
    this.onRefillAbilities();
    if (withSparkle) {
      this.spawnDust(this.x, this.y, 0x38bdf8, 5);
    }
  }

  /** A stomp bounce. Refills air abilities so chaining feels great. */
  bounce(strength = TUNING.stompBounce): void {
    this.endDash();
    this.body.setVelocityY(-strength);
    this.jumpCutDone = true;
    this.refillAbilities(false);
    this.squash(0.85, 1.16);
  }

  protected tryAirJump(): boolean {
    return false;
  }

  protected onRefillAbilities(): void {
    // Subclasses override to refill air jumps.
  }

  springBounce(): void {
    this.endDash();
    this.body.setVelocityY(-TUNING.springVelocity);
    this.jumpCutDone = false;
    this.refillAbilities(false);
    this.squash(0.8, 1.24);
    audio.play('spring');
  }

  /** Take a hit. Returns false when still invulnerable (nothing happened). */
  hurt(fromX: number, time: number): boolean {
    if (this.dead || this.isInvulnerable(time)) return false;

    this.endDash();
    this.invulnUntil = time + TUNING.invulnMs;
    const away = this.x < fromX ? -1 : 1;
    this.body.setVelocity(away * TUNING.knockbackX, -TUNING.knockbackY);
    this.play(PLAYER_ANIM.hurt, true);
    audio.play('hurt');

    this.setTint(0xff8a8a);
    this.scene.time.delayedCall(150, () => {
      if (this.active) this.clearTint();
    });
    return true;
  }

  /** Death animation. The scene decides when to restart. */
  kill(): void {
    if (this.dead) return;
    this.dead = true;
    this.endDash();
    this.body.checkCollision.none = true;
    this.body.setVelocity(0, -260);
    this.body.setAllowGravity(true);
    this.play(PLAYER_ANIM.hurt, true);
    this.setTint(0xff6b6b);
    audio.play('hurt');
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      y: this.y - 48,
      duration: 550,
      delay: 120,
    });
  }

  private endDash(): void {
    if (!this.body.allowGravity) {
      this.body.setAllowGravity(true);
      this.body.setVelocityX(this.body.velocity.x * 0.65);
    }
    this.dashUntil = 0;
  }

  private setDashReady(ready: boolean): void {
    if (this.dashReady === ready) return;
    this.dashReady = ready;
    bus.emit('dash:changed', { ready });
  }

  private squash(scaleX: number, scaleY: number): void {
    this.scene.tweens.killTweensOf(this);
    this.setScale(scaleX, scaleY);
    this.scene.tweens.add({
      targets: this,
      scaleX: 1,
      scaleY: 1,
      duration: 130,
      ease: 'Quad.easeOut',
    });
  }

  private spawnAfterimage(): void {
    const ghost = this.scene.add
      .image(this.x, this.y, this.texture.key, Number(this.frame.name) || 0)
      .setFlipX(this.flipX)
      .setDepth(DEPTH.player - 1)
      .setTint(0x4de8b4)
      .setAlpha(0.55);
    this.scene.tweens.add({
      targets: ghost,
      alpha: 0,
      scale: 0.9,
      duration: 180,
      onComplete: () => ghost.destroy(),
    });
  }

  private spawnDust(x: number, y: number, tint: number, quantity: number): void {
    const emitter = this.scene.add.particles(x, y, TEX.particle, {
      speed: { min: 25, max: 95 },
      angle: { min: 190, max: 350 },
      lifespan: 260,
      scale: { start: 0.65, end: 0 },
      alpha: { start: 0.75, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(quantity);
    this.scene.time.delayedCall(350, () => emitter.destroy());
  }
}
