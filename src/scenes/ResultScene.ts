import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { audio } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import type { RunResult } from '@/types';

/** End-of-level / game-over summary screen with clear run & level best stats. */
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
    const level = getLevel(data.levelId);
    const next = nextLevel(data.levelId);
    const best = save.bestFor(data.levelId);

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, complete ? 0x0b1f1c : 0x241016, 0.95)
      .setOrigin(0)
      .setDepth(DEPTH.background);

    const heading = complete
      ? data.isAiRoom
        ? 'CIPHER ROOM CLEARED'
        : 'LEVEL COMPLETE'
      : 'GAME OVER';

    this.add
      .text(GAME.WIDTH / 2, 92, heading, {
        fontFamily: GAME.FONT,
        fontSize: '48px',
        fontStyle: 'bold',
        color: complete ? '#7ef2d0' : '#ffb4b4',
        stroke: '#09111a',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .text(GAME.WIDTH / 2, 142, level?.name ?? data.levelId, {
        fontFamily: GAME.FONT,
        fontSize: '20px',
        color: '#eaf3ff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    const timeSec = (data.timeMs / 1000).toFixed(1);
    const lines = complete
      ? [
          `Stage Coins       ${data.levelCoins}   (Run Total: ${data.coins})`,
          `Data Crystals     ${data.crystals} / ${data.totalCrystals}`,
          `Clear Time        ${timeSec} s`,
          `Total Score       ${data.score}`,
          `Deaths            ${data.deaths}   ·   Lives Left: ${data.lives}`,
        ]
      : [
          `Stage Coins       ${data.levelCoins}`,
          `Data Crystals     ${data.crystals} / ${data.totalCrystals}`,
          `Total Score       ${data.score}`,
          `Time Elapsed      ${timeSec} s`,
        ];

    this.add
      .rectangle(GAME.WIDTH / 2, 232, 470, 128, 0x09111a, 0.65)
      .setStrokeStyle(1, 0xffffff, 0.16)
      .setDepth(DEPTH.overlay - 1);

    this.add
      .text(GAME.WIDTH / 2, 180, lines.join('\n'), {
        fontFamily: GAME.MONO,
        fontSize: '15px',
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
      this.add
        .text(
          GAME.WIDTH / 2,
          318,
          `Personal Best:  ${best.coins} coins${bestCrystals} · ${best.score} pts${bestTime}`,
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
