import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { loadTuningOverrides } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { AUDIO_FILES, IMAGES, MUSIC } from '@/core/assets';
import { registerAnimations } from '@/core/animations';
import { audio } from '@/core/audio';
import { createBackground } from '@/core/background';
import { createGameTextures, TEX } from '@/core/textures';
import { PLAYER_SPEC } from '@/content/player';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';

/**
 * Boot: build the generated art, configure global captures, and restore tuning.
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
    const cx = GAME.WIDTH / 2;
    this.add.rectangle(cx, 264, 340, 8, 0x16242e).setOrigin(0.5);
    const bar = this.add.rectangle(cx - 170, 264, 8, 12, 0x4de8b4).setOrigin(0, 0.5);
    const label = this.add
      .text(cx, 238, 'LOADING DECODIFY…', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: '#dbe7ff',
      })
      .setOrigin(0.5);
    this.load.on('progress', (value: number) => {
      bar.width = 8 + 332 * value;
    });

    for (const image of IMAGES) {
      this.load.image(image.key, image.path);
    }
    for (const file of AUDIO_FILES) {
      this.load.audio(file.key, file.path);
    }

    this.load.once('complete', () => {
      label.destroy();
    });
  }

  create(): void {
    audio.bindSoundManager(this.sound);
    registerAnimations(this, PLAYER_SPEC);
    this.scene.start(SCENES.TITLE);
  }
}

export class TitleScene extends Phaser.Scene {
  private resetArmed = false;
  private footer!: Phaser.GameObjects.Text;
  private soundBtn?: Button;

  constructor() {
    super(SCENES.TITLE);
  }

  create(): void {
    this.resetArmed = false;
    const theme = resolveTheme('blackforest');
    createBackground(this, theme, GAME.WIDTH);

    const centerX = GAME.WIDTH / 2;

    this.add
      .text(centerX, 118, 'DECODIFY', {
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
      .text(centerX, 184, 'Echoes of the BlackForest  ·  Team Cou_BlackForest', {
        fontFamily: GAME.FONT,
        fontSize: '19px',
        color: '#7ef2d0',
        stroke: '#091418',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .rectangle(centerX, 218, 520, 24, 0x091418, 0.78)
      .setStrokeStyle(1, 0x4de8b4, 0.35)
      .setDepth(DEPTH.overlay - 1);

    this.add
      .text(centerX, 218, '3 WORLDS  ·  9 STAGES  ·  FERRY CROSSINGS  ·  AIR-DASH  ·  AI ROOM', {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        color: '#dbe7ff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.soundBtn = new Button(this, GAME.WIDTH - 96, 36, this.soundButtonText(), {
      width: 148,
      height: 32,
      onClick: () => {
        audio.toggleMute();
        this.soundBtn?.setLabel(this.soundButtonText());
      },
    });

    // Decorative orbiting Data Crystals flanking the hero
    const leftCrystal = this.add.image(centerX - 110, 294, TEX.crystal).setScale(1.6).setDepth(DEPTH.overlay);
    const rightCrystal = this.add.image(centerX + 110, 294, TEX.crystal).setScale(1.6).setDepth(DEPTH.overlay);
    this.tweens.add({
      targets: [leftCrystal, rightCrystal],
      y: 280,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const hero = this.add
      .sprite(centerX, 296, PLAYER_SPEC.texture, 0)
      .setScale(3.2)
      .setDepth(DEPTH.overlay);
    hero.play('player-run');
    this.tweens.add({
      targets: hero,
      y: 280,
      duration: 420,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.add
      .rectangle(centerX, 382, 360, 44, 0x0b161a, 0.88)
      .setStrokeStyle(2, 0x4de8b4, 0.88)
      .setDepth(DEPTH.overlay - 1);

    const prompt = this.add
      .text(centerX, 382, 'Press ENTER or tap to play', {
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
      .rectangle(centerX, 446, 840, 30, 0x091117, 0.82)
      .setStrokeStyle(1, 0xffffff, 0.14)
      .setDepth(DEPTH.overlay - 1);

    this.add
      .text(
        centerX,
        446,
        'A/D Move  ·  SPACE Jump/Wall-Jump/Double-Jump  ·  SHIFT/X Dash  ·  S Drop  ·  M Mute  ·  ~ Tuning',
        {
          fontFamily: GAME.MONO,
          fontSize: '11.5px',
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
    this.input.on('pointerdown', (_ptr: Phaser.Input.Pointer, currentlyOver: Phaser.GameObjects.GameObject[]) => {
      if (currentlyOver.length === 0) this.play();
    });
    prompt.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.play());
    this.input.keyboard?.on('keydown-R', () => this.resetProgress());
    this.input.keyboard?.on('keydown-M', () => {
      audio.unlock();
      audio.toggleMute();
      this.soundBtn?.setLabel(this.soundButtonText());
    });
  }

  private soundButtonText(): string {
    return audio.isMuted ? 'Sound: OFF [M]' : 'Sound: ON [M]';
  }

  private play(): void {
    audio.unlock();
    audio.play('ui');
    audio.startMusic(MUSIC.title);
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
