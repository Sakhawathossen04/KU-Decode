import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { audio } from '@/core/audio';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { Button } from '@/ui/Button';

/** Pause overlay with full mouse and keyboard (Up/Down/Enter) navigation. */
export class PauseScene extends Phaser.Scene {
  private levelId = '1-1';
  private buttons: Button[] = [];
  private selected = 0;

  constructor() {
    super(SCENES.PAUSE);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? '1-1';
    this.buttons = [];
    this.selected = 0;
    input.clearTransient();

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x05080d, 0.76)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.overlay - 1);

    this.add
      .text(GAME.WIDTH / 2, 120, 'PAUSED', {
        fontFamily: GAME.FONT,
        fontSize: '52px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0b1220',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.buttons.push(
      new Button(this, GAME.WIDTH / 2, 224, 'Resume', {
        primary: true,
        onClick: () => this.resume(),
      }),
      new Button(this, GAME.WIDTH / 2, 286, 'Restart level', {
        onClick: () => this.restart(),
      }),
      new Button(this, GAME.WIDTH / 2, 348, 'Quit to level select', {
        onClick: () => this.quit(),
      }),
    );
    this.selectButton(0);

    this.add
      .text(GAME.WIDTH / 2, 424, '↑ ↓ / ENTER  select    ·    ESC / P  resume    ·    R  restart    ·    Q  quit', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#dbe7ff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.input.keyboard?.on('keydown-UP', () => this.selectButton(this.selected - 1));
    this.input.keyboard?.on('keydown-W', () => this.selectButton(this.selected - 1));
    this.input.keyboard?.on('keydown-DOWN', () => this.selectButton(this.selected + 1));
    this.input.keyboard?.on('keydown-S', () => this.selectButton(this.selected + 1));
    this.input.keyboard?.on('keydown-ENTER', () => this.buttons[this.selected]?.trigger());
    this.input.keyboard?.on('keydown-SPACE', () => this.buttons[this.selected]?.trigger());
    this.input.keyboard?.on('keydown-ESC', () => this.resume());
    this.input.keyboard?.on('keydown-P', () => this.resume());
    this.input.keyboard?.on('keydown-R', () => this.restart());
    this.input.keyboard?.on('keydown-Q', () => this.quit());
    this.input.keyboard?.on('keydown-M', () => {
      audio.unlock();
      audio.toggleMute();
    });
  }

  private selectButton(index: number): void {
    if (this.buttons.length === 0) return;
    this.selected = (index + this.buttons.length) % this.buttons.length;
    this.buttons.forEach((btn, i) => btn.setSelected(i === this.selected));
  }

  private resume(): void {
    this.scene.resume(SCENES.GAME);
    this.scene.stop();
  }

  private restart(): void {
    gameState.restartCurrentLevel();
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.GAME, { levelId: this.levelId });
  }

  private quit(): void {
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.LEVEL_SELECT);
  }
}
