import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { audio } from '@/core/audio';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export interface NpcOptions {
  name: string;
  lines: string[];
  /** Optional texture key. Defaults to the built-in robot. */
  texture?: string;
}

/**
 * A friendly NPC with an interactive speech bubble and idle indicator.
 */
export class Npc extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly npcName: string;
  private lines: string[];
  private lineIndex = 0;
  private nextTalkAt = 0;
  private bubble?: Phaser.GameObjects.Text;
  private label: Phaser.GameObjects.Text;
  private promptDot: Phaser.GameObjects.Text;

  constructor(scene: GameScene, x: number, y: number, options: NpcOptions) {
    super(scene, x, y, options.texture ?? TEX.npc);
    this.npcName = options.name;
    this.lines = options.lines.length > 0 ? options.lines : ['...'];

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.npcs);
    this.body.setSize(26, 28);
    this.body.setOffset(3, 4);
    scene.groups.npcs.add(this);

    this.label = scene.add
      .text(x, y + 19, this.npcName, {
        fontFamily: GAME.FONT,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#eaf3ff',
        stroke: '#0b1220',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.npcs);

    this.promptDot = scene.add
      .text(x, y - 24, '···', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#ffd166',
        stroke: '#0b1220',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.npcs);

    scene.tweens.add({
      targets: this.promptDot,
      y: y - 28,
      duration: 750,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.once('destroy', () => {
      this.label.destroy();
      this.promptDot.destroy();
      this.bubble?.destroy();
    });
  }

  /**
   * Replace the dialogue and restart at the first line.
   * Used by the Track E AI dynamic dialogue updater when lines arrive.
   */
  setLines(lines: string[]): void {
    if (lines.length === 0) return;
    this.lines = lines;
    this.lineIndex = 0;
  }

  /** Show the next line. Ignored if the player is still reading. */
  talk(time: number): void {
    if (time < this.nextTalkAt) return;
    this.nextTalkAt = time + 1200;

    const line = this.lines[this.lineIndex % this.lines.length];
    this.lineIndex += 1;
    audio.play('ui');
    this.showBubble(line);
  }

  private showBubble(line: string): void {
    this.bubble?.destroy();
    this.promptDot.setVisible(false);

    const safeX = Phaser.Math.Clamp(this.x, 120, Math.max(120, this.scene.physics.world.bounds.width - 120));
    const safeY = Math.max(96, this.y - 24);

    const bubble = this.scene.add
      .text(safeX, safeY, line, {
        fontFamily: GAME.FONT,
        fontSize: '12px',
        color: '#0d1117',
        backgroundColor: '#f4f8ff',
        padding: { x: 9, y: 6 },
        align: 'center',
        wordWrap: { width: 210 },
      })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.npcs + 2)
      .setAlpha(0);

    this.bubble = bubble;

    this.scene.tweens.add({
      targets: bubble,
      alpha: 1,
      y: bubble.y - 6,
      duration: 140,
      ease: 'Back.easeOut',
    });

    this.scene.time.delayedCall(3800, () => {
      if (this.bubble !== bubble) return;
      this.scene.tweens.add({
        targets: bubble,
        alpha: 0,
        duration: 200,
        onComplete: () => {
          if (this.bubble === bubble) {
            this.bubble = undefined;
            if (this.active) this.promptDot.setVisible(true);
          }
          bubble.destroy();
        },
      });
    });
  }
}
