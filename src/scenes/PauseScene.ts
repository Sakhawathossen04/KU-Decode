import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { MUSIC } from '@/core/assets';
import { audio } from '@/core/audio';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { Button } from '@/ui/Button';

/** Pause overlay with Audio toggle, Assist Accessibility options, and keyboard navigation. */
export class PauseScene extends Phaser.Scene {
  private levelId = '1-1';
  private buttons: Button[] = [];
  private selected = 0;

  constructor() {
    super(SCENES.PAUSE);
  }

  create(data: { levelId?: string }): void {
    this.scene.bringToTop();
    this.levelId = data.levelId ?? '1-1';
    this.buttons = [];
    this.selected = 0;
    input.clearTransient();

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, 0x05080d, 0.86)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.overlay - 1);

    this.add
      .text(GAME.WIDTH / 2, 74, 'PAUSED', {
        fontFamily: GAME.FONT,
        fontSize: '46px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0b1220',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    const audioBtn = new Button(
      this,
      GAME.WIDTH / 2,
      204,
      `Audio: ${audio.isMuted ? 'MUTED' : 'ON'} [M]`,
      {
        width: 310,
        height: 40,
        onClick: () => {
          const muted = audio.toggleMute();
          audioBtn.setLabel(`Audio: ${muted ? 'MUTED' : 'ON'} [M]`);
        },
      },
    );

    const extraLivesBtn = new Button(
      this,
      GAME.WIDTH / 2,
      252,
      `Assist · 5 Max Lives: ${gameState.assist.extraLives ? 'ON' : 'OFF'}`,
      {
        width: 310,
        height: 40,
        onClick: () => {
          const on = gameState.toggleExtraLives();
          extraLivesBtn.setLabel(`Assist · 5 Max Lives: ${on ? 'ON' : 'OFF'}`);
        },
      },
    );

    const slowMoBtn = new Button(
      this,
      GAME.WIDTH / 2,
      300,
      `Assist · 80% Practice Speed: ${gameState.assist.slowMo ? 'ON' : 'OFF'}`,
      {
        width: 310,
        height: 40,
        onClick: () => {
          const on = gameState.toggleSlowMo();
          slowMoBtn.setLabel(`Assist · 80% Practice Speed: ${on ? 'ON' : 'OFF'}`);
        },
      },
    );

    this.buttons.push(
      new Button(this, GAME.WIDTH / 2, 152, 'Resume', {
        width: 310,
        height: 42,
        primary: true,
        onClick: () => this.resume(),
      }),
      audioBtn,
      extraLivesBtn,
      slowMoBtn,
      new Button(this, GAME.WIDTH / 2, 352, 'Restart level [R]', {
        width: 310,
        height: 40,
        onClick: () => this.restart(),
      }),
      new Button(this, GAME.WIDTH / 2, 400, 'Quit to level select [Q]', {
        width: 310,
        height: 40,
        onClick: () => this.quit(),
      }),
    );
    this.selectButton(0);

    this.add
      .text(
        GAME.WIDTH / 2,
        462,
        '↑ ↓ / ENTER  select   ·   ESC / P  resume   ·   M  mute   ·   R  restart   ·   Q  quit',
        {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#dbe7ff',
        },
      )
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
      const muted = audio.toggleMute();
      audioBtn.setLabel(`Audio: ${muted ? 'MUTED' : 'ON'} [M]`);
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
    audio.stopSfx();
    gameState.restartCurrentLevel();
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.GAME, { levelId: this.levelId });
  }

  private quit(): void {
    audio.stopSfx();
    audio.startMusic(MUSIC.title);
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.LEVEL_SELECT);
  }
}
