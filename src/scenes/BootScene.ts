import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { loadTuningOverrides } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { registerAnimations } from '@/core/animations';
import { audio } from '@/core/audio';
import { createBackground } from '@/core/background';
import { createGameTextures } from '@/core/textures';
import { PLAYER_SPEC } from '@/content/player';
import { save } from '@/systems/SaveManager';

/**
 * Boot: build the generated art and restore tuning, then move on.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.BOOT);
  }

  create(): void {
    loadTuningOverrides();
    createGameTextures(this);
    this.input.keyboard?.addCapture([
      Phaser.Input.Keyboard.KeyCodes.SPACE,
      Phaser.Input.Keyboard.KeyCodes.UP,
      Phaser.Input.Keyboard.KeyCodes.DOWN,
      Phaser.Input.Keyboard.KeyCodes.LEFT,
      Phaser.Input.Keyboard.KeyCodes.RIGHT,
    ]);
    this.scene.start(SCENES.PRELOAD);
  }
}

/**
 * Preload: external asset hook + animation registration.
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SCENES.PRELOAD);
  }

  preload(): void {
    // External assets in `public/assets/` can be preloaded here if desired.
  }

  create(): void {
    registerAnimations(this, PLAYER_SPEC);
    this.scene.start(SCENES.TITLE);
  }
}

export class TitleScene extends Phaser.Scene {
  private resetArmed = false;
  private footer!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.TITLE);
  }

  create(): void {
    this.resetArmed = false;
    const theme = resolveTheme('blackforest');
    createBackground(this, theme, GAME.WIDTH);

    const centerX = GAME.WIDTH / 2;

    this.add
      .text(centerX, 138, 'DECODIFY', {
        fontFamily: GAME.FONT,
        fontSize: '74px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#091418',
        strokeThickness: 11,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay)
      .setShadow(0, 6, '#00000088', 14);

    this.add
      .text(centerX, 206, 'Echoes of the BlackForest  ·  Team Cou_BlackForest', {
        fontFamily: GAME.FONT,
        fontSize: '19px',
        color: '#7ef2d0',
        stroke: '#091418',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    const hero = this.add
      .sprite(centerX, 286, PLAYER_SPEC.texture, 0)
      .setScale(3.2)
      .setDepth(DEPTH.overlay);
    hero.play('player-run');
    this.tweens.add({
      targets: hero,
      y: 270,
      duration: 420,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.add
      .rectangle(centerX, 376, 360, 44, 0x0b161a, 0.86)
      .setStrokeStyle(2, 0x4de8b4, 0.85)
      .setDepth(DEPTH.overlay - 1);

    const prompt = this.add
      .text(centerX, 376, 'Press ENTER or tap to play', {
        fontFamily: GAME.FONT,
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.tweens.add({
      targets: prompt,
      alpha: 0.72,
      duration: 750,
      yoyo: true,
      repeat: -1,
    });

    this.add
      .rectangle(centerX, 444, 780, 30, 0x091117, 0.8)
      .setStrokeStyle(1, 0xffffff, 0.14)
      .setDepth(DEPTH.overlay - 1);

    this.add
      .text(
        centerX,
        444,
        'A/D Move  ·  SPACE Jump/Double-Jump  ·  SHIFT/X Dash  ·  S Drop  ·  M Mute  ·  ~ Tuning',
        {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#e2eeff',
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .rectangle(centerX, GAME.HEIGHT - 28, 430, 24, 0x091117, 0.72)
      .setDepth(DEPTH.overlay - 1);

    this.footer = this.add
      .text(centerX, GAME.HEIGHT - 28, 'DD-2026-5A2BF015  ·  R twice resets saved progress', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#b8cde8',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.input.keyboard?.on('keydown-ENTER', () => this.play());
    this.input.keyboard?.on('keydown-SPACE', () => this.play());
    this.input.once('pointerdown', () => this.play());
    this.input.keyboard?.on('keydown-R', () => this.resetProgress());
    this.input.keyboard?.on('keydown-M', () => {
      audio.unlock();
      audio.toggleMute();
    });
  }

  private play(): void {
    audio.unlock();
    audio.play('ui');
    audio.startMusic();
    this.scene.start(SCENES.LEVEL_SELECT);
  }

  private resetProgress(): void {
    if (!this.resetArmed) {
      this.resetArmed = true;
      this.footer.setText('Press R again to erase saved progress').setColor('#ffb4b4');
      this.time.delayedCall(2500, () => {
        if (!this.scene.isActive()) return;
        this.resetArmed = false;
        this.footer
          .setText('DD-2026-5A2BF015  ·  R twice resets saved progress')
          .setColor('#b8cde8');
      });
      return;
    }

    save.reset();
    this.resetArmed = false;
    this.footer.setText('Progress erased.').setColor('#7ef2d0');
  }
}
