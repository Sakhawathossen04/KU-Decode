import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { audio } from '@/core/audio';

export interface ButtonOptions {
  width?: number;
  height?: number;
  primary?: boolean;
  onClick: () => void;
}

/**
 * Interactive menu button with crisp contrast, hover/selection feedback, and
 * keyboard trigger support.
 */
export class Button extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Rectangle;
  private labelText: Phaser.GameObjects.Text;
  private normal: number;
  private hover: number;
  private onClickHandler: () => void;

  constructor(scene: Phaser.Scene, x: number, y: number, label: string, options: ButtonOptions) {
    super(scene, x, y);

    const width = options.width ?? 260;
    const height = options.height ?? 46;
    this.normal = options.primary ? 0x208f68 : 0x263347;
    this.hover = options.primary ? 0x2ab684 : 0x354763;
    this.onClickHandler = options.onClick;

    this.bg = scene.add.rectangle(0, 0, width, height, this.normal, 1).setOrigin(0.5);
    this.bg.setStrokeStyle(2, 0xdbe7ff, 0.28);

    this.labelText = scene.add
      .text(0, 0, label, {
        fontFamily: GAME.FONT,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    this.add([this.bg, this.labelText]);
    this.setSize(width, height);
    this.setDepth(DEPTH.overlay);
    this.setInteractive({ useHandCursor: true });

    this.on('pointerover', () => this.setSelected(true));
    this.on('pointerout', () => this.setSelected(false));
    this.on('pointerdown', () => this.trigger());

    scene.add.existing(this);
  }

  setSelected(selected: boolean): void {
    this.bg.setFillStyle(selected ? this.hover : this.normal);
    this.bg.setStrokeStyle(selected ? 3 : 2, selected ? 0xffd166 : 0xdbe7ff, selected ? 0.95 : 0.28);
    this.setScale(selected ? 1.03 : 1);
  }

  setLabel(label: string): void {
    this.labelText.setText(label);
  }

  trigger(): void {
    audio.unlock();
    audio.play('ui');
    this.onClickHandler();
  }
}
