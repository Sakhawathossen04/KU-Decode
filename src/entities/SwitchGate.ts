import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { audio } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * Channel-linked floor switch. Stepping on it broadcasts `switch:toggled`
 * on the EventBus to open matching LaserGates.
 */
export class Switch extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly channel: string;
  private triggered = false;

  constructor(scene: GameScene, x: number, y: number, channel = 'a') {
    super(scene, x, y, TEX.switchOff);
    this.channel = channel;

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.items);
    this.body.setSize(24, 18);
    this.body.setOffset(4, 14);
    scene.groups.switches.add(this);
  }

  press(): boolean {
    if (this.triggered) return false;
    this.triggered = true;
    this.setTexture(TEX.switchOn);
    audio.play('switch');
    bus.emit('switch:toggled', { channel: this.channel, active: true });
    bus.emit('toast', { text: `Terminal [${this.channel.toUpperCase()}] activated!` });
    return true;
  }
}

/**
 * Solid laser barrier anchored on a floor tile. Opens when its matching
 * `channel` receives an active `switch:toggled` event (or `'boss'` defeat).
 */
export class LaserGate extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly channel: string;
  private opened = false;
  private offBus: () => void;

  constructor(scene: GameScene, x: number, y: number, channel = 'a') {
    super(scene, x, y + GAME.TILE_SIZE / 2, TEX.gate);
    this.channel = channel;
    this.setOrigin(0.5, 1);

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.platforms);
    this.body.setSize(18, 60);
    this.body.setOffset(7, 4);
    scene.groups.gates.add(this);

    this.offBus = bus.on('switch:toggled', (payload) => {
      if (payload.channel === this.channel && payload.active) {
        this.open();
      }
    });

    this.once('destroy', () => {
      this.offBus();
    });
  }

  open(): void {
    if (this.opened) return;
    this.opened = true;
    this.body.enable = false;
    this.scene.tweens.add({
      targets: this,
      scaleY: 0.05,
      alpha: 0,
      duration: 240,
      ease: 'Quad.easeOut',
      onComplete: () => this.destroy(),
    });
  }
}
