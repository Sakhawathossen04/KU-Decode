import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { audio } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { getLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { TouchControls } from '@/ui/TouchControls';

/**
 * Heads-up display running in parallel above GameScene.
 */
export class HudScene extends Phaser.Scene {
  private coinsText!: Phaser.GameObjects.Text;
  private crystalsText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private dashText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private muteText!: Phaser.GameObjects.Text;
  private assistTag!: Phaser.GameObjects.Text;

  private bossContainer!: Phaser.GameObjects.Container;
  private bossLabel!: Phaser.GameObjects.Text;
  private bossFill!: Phaser.GameObjects.Rectangle;

  private toast!: Phaser.GameObjects.Text;
  private toastTimer?: Phaser.Time.TimerEvent;
  private touch?: TouchControls;
  private unsubscribers: Array<() => void> = [];
  private levelId = '';

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? gameState.currentLevelId;
    const level = getLevel(this.levelId);

    this.add
      .rectangle(0, 0, GAME.WIDTH, 54, 0x09111a, 0.72)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);

    this.add.image(26, 27, TEX.coin).setScale(0.9).setScrollFactor(0).setDepth(DEPTH.hud);
    this.coinsText = this.add
      .text(42, 27, '', { fontFamily: GAME.FONT, fontSize: '17px', fontStyle: 'bold', color: '#ffe9a8' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.add.image(102, 27, TEX.crystal).setScale(0.85).setScrollFactor(0).setDepth(DEPTH.hud);
    this.crystalsText = this.add
      .text(118, 27, '', { fontFamily: GAME.FONT, fontSize: '16px', fontStyle: 'bold', color: '#7ef2d0' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.scoreText = this.add
      .text(182, 27, '', { fontFamily: GAME.MONO, fontSize: '14px', color: '#dbe7ff' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH / 2, 10, level?.name ?? '', {
        fontFamily: GAME.FONT,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud)
      .setShadow(0, 2, '#00000088', 3);

    this.timerText = this.add
      .text(GAME.WIDTH / 2, 31, '00:00.0', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#9fb4cc',
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud);

    this.assistTag = this.add
      .text(GAME.WIDTH / 2 + 86, 27, '', {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        color: '#ffd166',
      })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.dashText = this.add
      .text(GAME.WIDTH - 246, 27, 'DASH RDY', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#4de8b4',
      })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.livesText = this.add
      .text(GAME.WIDTH - 134, 27, '', { fontFamily: GAME.FONT, fontSize: '17px', color: '#ff8ba5' })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.muteText = this.add
      .text(GAME.WIDTH - 80, 27, audio.isMuted ? 'SFX OFF' : 'SFX ON', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        fontStyle: 'bold',
        color: audio.isMuted ? '#fca5a5' : '#7ef2d0',
        backgroundColor: '#13202acc',
        padding: { x: 6, y: 4 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        audio.unlock();
        audio.toggleMute();
      });

    this.add
      .text(GAME.WIDTH - 22, 27, '❚❚', {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pauseGame());

    const bossBg = this.add.rectangle(0, 0, 280, 28, 0x09111a, 0.85).setStrokeStyle(1, 0x5ce1e6, 0.7);
    const bossTrack = this.add.rectangle(0, 6, 240, 8, 0x1e293b, 1).setOrigin(0.5);
    this.bossFill = this.add.rectangle(-120, 6, 240, 8, 0xff4d6d, 1).setOrigin(0, 0.5);
    this.bossLabel = this.add
      .text(0, -8, 'VAULT SENTINEL', {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0.5);

    this.bossContainer = this.add
      .container(GAME.WIDTH / 2, 72, [bossBg, bossTrack, this.bossFill, this.bossLabel])
      .setScrollFactor(0)
      .setDepth(DEPTH.hud)
      .setVisible(false);

    // Position toast right below top HUD (never over ground hazards or NPC dialogue bubbles).
    this.toast = this.add
      .text(GAME.WIDTH / 2, 74, '', {
        fontFamily: GAME.FONT,
        fontSize: '13px',
        color: '#f4f8ff',
        backgroundColor: '#09111ae2',
        padding: { x: 14, y: 6 },
        align: 'center',
        wordWrap: { width: 620 },
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud)
      .setAlpha(0);

    this.refreshStats();
    this.refreshAssist();
    if (gameState.activeBoss) {
      this.refreshBoss({ active: true, ...gameState.activeBoss });
    }

    this.unsubscribers.push(
      bus.on('coins:changed', () => this.refreshStats()),
      bus.on('crystals:changed', () => this.refreshStats()),
      bus.on('score:changed', () => this.refreshStats()),
      bus.on('lives:changed', () => this.refreshStats()),
      bus.on('assist:changed', () => {
        this.refreshStats();
        this.refreshAssist();
      }),
      bus.on('dash:changed', ({ ready }) => this.refreshDash(ready)),
      bus.on('mute:changed', ({ muted }) => {
        this.muteText
          .setText(muted ? 'SFX OFF' : 'SFX ON')
          .setColor(muted ? '#fca5a5' : '#7ef2d0');
      }),
      bus.on('boss:changed', (payload) => this.refreshBoss(payload)),
      bus.on('toast', ({ text }) => {
        if (text) this.showToast(text);
        else this.hideToast();
      }),
    );

    if (level?.hint) {
      this.time.delayedCall(350, () => this.showToast(level.hint ?? ''));
    }

    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      this.touch = new TouchControls(this);
    }

    this.events.once('shutdown', () => {
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.toastTimer?.remove(false);
      this.toastTimer = undefined;
      this.touch?.destroy();
      this.touch = undefined;
    });
  }

  override update(): void {
    if (!this.timerText) return;
    const totalSec = gameState.levelElapsedMs / 1000;
    const mins = Math.floor(totalSec / 60);
    const secs = (totalSec % 60).toFixed(1).padStart(4, '0');
    this.timerText.setText(`${String(mins).padStart(2, '0')}:${secs}`);
  }

  private refreshStats(): void {
    this.coinsText.setText(`${gameState.coins}`);
    this.crystalsText.setText(`${gameState.levelCrystals}/${gameState.totalLevelCrystals}`);
    this.scoreText.setText(`SCORE ${gameState.score}`);
    const filled = '♥'.repeat(gameState.lives);
    const empty = '♡'.repeat(Math.max(0, gameState.maxLives - gameState.lives));
    this.livesText.setText(filled + empty);
    this.livesText.setColor(gameState.lives === 1 ? '#ff4d6d' : '#ff8ba5');
  }

  private refreshAssist(): void {
    const tags: string[] = [];
    if (gameState.assist.extraLives) tags.push('5♥');
    if (gameState.assist.slowMo) tags.push('80%');
    this.assistTag.setText(tags.length > 0 ? `[${tags.join(' ')}]` : '');
  }

  private refreshDash(ready: boolean): void {
    if (!this.dashText) return;
    this.dashText
      .setText(ready ? 'DASH RDY' : 'DASH ...')
      .setColor(ready ? '#4de8b4' : '#64748b');
  }

  private refreshBoss(payload: { active: boolean; name: string; hp: number; maxHp: number }): void {
    if (!this.bossContainer) return;
    this.bossContainer.setVisible(payload.active);
    this.toast?.setY(payload.active ? 98 : 66);
    if (!payload.active) return;
    this.bossLabel.setText(`${payload.name.toUpperCase()}  (${payload.hp}/${payload.maxHp})`);
    const ratio = payload.maxHp > 0 ? Math.max(0, payload.hp / payload.maxHp) : 0;
    this.bossFill.width = 240 * ratio;
  }

  private showToast(text: string): void {
    this.toastTimer?.remove(false);
    this.tweens.killTweensOf(this.toast);
    this.toast.setY(this.bossContainer?.visible ? 98 : 66);
    this.toast.setText(text).setAlpha(0);

    this.tweens.add({
      targets: this.toast,
      alpha: 1,
      duration: 180,
      onComplete: () => {
        this.toastTimer = this.time.delayedCall(3400, () => {
          this.tweens.add({ targets: this.toast, alpha: 0, duration: 320 });
        });
      },
    });
  }

  private hideToast(): void {
    this.toastTimer?.remove(false);
    this.tweens.killTweensOf(this.toast);
    this.toast.setAlpha(0);
  }

  private pauseGame(): void {
    if (this.scene.isPaused(SCENES.GAME)) return;
    this.scene.pause(SCENES.GAME);
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelId });
  }
}
