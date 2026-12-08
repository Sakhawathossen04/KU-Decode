import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { MUSIC } from '@/core/assets';
import { audio } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import type { ClearRank, RunResult } from '@/types';

const RANK_STYLE: Record<ClearRank, { color: string; bg: number }> = {
  S: { color: '#ffd166', bg: 0x3b2d0a },
  A: { color: '#5ce1e6', bg: 0x0e2f3d },
  B: { color: '#7ef2d0', bg: 0x103329 },
  C: { color: '#dbe7ff', bg: 0x1e293b },
};

/** End-of-level / campaign finale / game-over summary screen with Rank badge. */
export class ResultScene extends Phaser.Scene {
  private result!: RunResult;
  private buttons: Button[] = [];
  private selected = 0;

  constructor() {
    super(SCENES.RESULT);
  }

  create(data: RunResult): void {
    this.result = data;
    this.buttons = [];
    this.selected = 0;

    const complete = data.outcome === 'complete';
    audio.stopSfx();
    if (complete) {
      audio.startMusic(MUSIC.home);
    } else {
      audio.stopMusic();
    }
    const level = getLevel(data.levelId);
    const next = nextLevel(data.levelId);
    const best = save.bestFor(data.levelId);

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, complete ? 0x0b1f1c : 0x241016, 0.96)
      .setOrigin(0)
      .setDepth(DEPTH.background);

    const heading = !complete
      ? 'GAME OVER'
      : data.isCampaignFinale
        ? 'BLACKFOREST DECODED!'
        : data.isAiRoom
          ? 'CIPHER ROOM CLEARED'
          : 'LEVEL COMPLETE';

    this.add
      .text(GAME.WIDTH / 2, 74, heading, {
        fontFamily: GAME.FONT,
        fontSize: data.isCampaignFinale ? '44px' : '48px',
        fontStyle: 'bold',
        color: !complete ? '#ffb4b4' : data.isCampaignFinale ? '#ffd166' : '#7ef2d0',
        stroke: '#09111a',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .text(
        GAME.WIDTH / 2,
        122,
        data.isCampaignFinale
          ? `${level?.name ?? data.levelId}  ·  Team Cou_BlackForest Victory!`
          : (level?.name ?? data.levelId),
        {
          fontFamily: GAME.FONT,
          fontSize: '19px',
          color: '#eaf3ff',
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    if (complete && data.rank) {
      const style = RANK_STYLE[data.rank];
      this.add
        .rectangle(GAME.WIDTH - 140, 224, 112, 118, style.bg, 0.92)
        .setStrokeStyle(2, Phaser.Display.Color.HexStringToColor(style.color).color, 0.9)
        .setDepth(DEPTH.overlay - 1);
      this.add
        .text(GAME.WIDTH - 140, 184, 'RANK', {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#dbe7ff',
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
      this.add
        .text(GAME.WIDTH - 140, 232, data.rank, {
          fontFamily: GAME.FONT,
          fontSize: '56px',
          fontStyle: 'bold',
          color: style.color,
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    const timeSec = (data.timeMs / 1000).toFixed(1);
    const lines = complete
      ? [
          `Stage Coins       ${data.levelCoins}   (Run: ${data.coins})`,
          `Data Crystals     ${data.crystals} / ${data.totalCrystals}`,
          `Clear Time        ${timeSec} s`,
          `Max Stomp Combo   ${data.maxCombo}x`,
          `Total Score       ${data.score}   ·   Deaths: ${data.deaths}`,
        ]
      : [
          `Stage Coins       ${data.levelCoins}`,
          `Data Crystals     ${data.crystals} / ${data.totalCrystals}`,
          `Total Score       ${data.score}`,
          `Time Elapsed      ${timeSec} s`,
        ];

    const panelX = complete && data.rank ? GAME.WIDTH / 2 - 54 : GAME.WIDTH / 2;
    this.add
      .rectangle(panelX, 226, 460, 134, 0x09111a, 0.7)
      .setStrokeStyle(1, 0xffffff, 0.16)
      .setDepth(DEPTH.overlay - 1);

    this.add
      .text(panelX, 174, lines.join('\n'), {
        fontFamily: GAME.MONO,
        fontSize: '14px',
        color: '#e2eeff',
        align: 'left',
        lineSpacing: 7,
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.overlay);

    if (complete && best) {
      const bestTime = best.bestTimeMs ? ` · ${(best.bestTimeMs / 1000).toFixed(1)}s` : '';
      const bestCrystals =
        data.totalCrystals > 0 ? ` · ◆${best.crystals ?? 0}/${data.totalCrystals}` : '';
      const bestRank = best.rank ? ` · Rank ${best.rank}` : '';
      this.add
        .text(
          GAME.WIDTH / 2,
          318,
          `Personal Best:  ${best.coins} coins${bestCrystals} · ${best.score} pts${bestTime}${bestRank}`,
          {
            fontFamily: GAME.MONO,
            fontSize: '12px',
            color: '#9fb4cc',
          },
        )
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    if (complete && next) {
      this.buttons.push(
        new Button(this, GAME.WIDTH / 2, 384, `Next: ${next.name}`, {
          primary: true,
          onClick: () => this.startNext(next.id),
        }),
        new Button(this, GAME.WIDTH / 2, 444, 'Retry this level', {
          onClick: () => this.retry(),
        }),
      );
    } else {
      this.buttons.push(
        new Button(this, GAME.WIDTH / 2, 384, complete ? 'Back to level select' : 'Try again', {
          primary: true,
          onClick: () => (complete ? this.toSelect() : this.retry()),
        }),
        new Button(this, GAME.WIDTH / 2, 444, complete ? 'Replay this stage' : 'Level select', {
          onClick: () => (complete ? this.retry() : this.toSelect()),
        }),
      );
    }
    this.selectButton(0);

    if (data.isCampaignFinale && complete) {
      [0xffd166, 0x4de8b4, 0x5ce1e6].forEach((tint, idx) => {
        this.time.delayedCall(idx * 220, () => {
          const emitter = this.add.particles(200 + idx * 280, 120, TEX.particle, {
            speed: { min: 70, max: 210 },
            angle: { min: 0, max: 360 },
            lifespan: 800,
            gravityY: 220,
            scale: { start: 1.1, end: 0 },
            tint,
            emitting: false,
          });
          emitter.setDepth(DEPTH.effects);
          emitter.explode(18);
          this.time.delayedCall(900, () => emitter.destroy());
        });
      });
    }

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 24,
        complete && next
          ? 'ENTER  next   ·   R  retry   ·   ESC  level select'
          : 'ENTER / ESC  level select   ·   R  retry',
        { fontFamily: GAME.MONO, fontSize: '12px', color: '#c9d6e8' },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.input.keyboard?.on('keydown-UP', () => this.selectButton(this.selected - 1));
    this.input.keyboard?.on('keydown-DOWN', () => this.selectButton(this.selected + 1));
    this.input.keyboard?.on('keydown-ENTER', () => {
      if (complete && next) this.startNext(next.id);
      else if (complete) this.toSelect();
      else this.buttons[this.selected]?.trigger();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.toSelect());
    this.input.keyboard?.on('keydown-R', () => this.retry());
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

  private startNext(levelId: string): void {
    gameState.startLevel(levelId, true);
    this.scene.start(SCENES.GAME, { levelId });
  }

  private retry(): void {
    gameState.startRun(this.result.levelId);
    this.scene.start(SCENES.GAME, { levelId: this.result.levelId });
  }

  private toSelect(): void {
    bus.emit('toast', { text: '' });
    gameState.reset();
    this.scene.start(SCENES.LEVEL_SELECT);
  }
}
