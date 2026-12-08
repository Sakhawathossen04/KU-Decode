import Phaser from 'phaser';
import { generateCipherRoom } from '@/ai/cipherGenerator';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { audio } from '@/core/audio';
import { createBackground } from '@/core/background';
import { WORLDS, registerLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import type { ClearRank, LevelDef } from '@/types';

interface Card {
  kind: 'level' | 'ai';
  level?: LevelDef;
  row: number;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Rectangle;
  badge?: Phaser.GameObjects.Text;
  locked: boolean;
}

const RANK_COLORS: Record<ClearRank, string> = {
  S: '#ffd166',
  A: '#5ce1e6',
  B: '#7ef2d0',
  C: '#9fb4cc',
};

/**
 * Multi-world Level Select with campaign progress tracker, per-level Rank badges,
 * working `U` judge unlock shortcut across all stages, and AI Cipher Room card.
 */
export class LevelSelectScene extends Phaser.Scene {
  private cards: Card[] = [];
  private selected = 0;
  private generatingAi = false;

  constructor() {
    super(SCENES.LEVEL_SELECT);
  }

  create(): void {
    this.cards = [];
    this.selected = 0;
    this.generatingAi = false;

    const theme = resolveTheme('blackforest');
    createBackground(this, theme, GAME.WIDTH);

    const allStages = WORLDS.flatMap((w) => w.levels);
    let cleared = 0;
    let totalCrystals = 0;
    let foundCrystals = 0;
    for (const lvl of allStages) {
      const lvlCrystals = (lvl.objects ?? []).filter((o) => o.type === 'crystal').length;
      totalCrystals += lvlCrystals;
      const best = save.bestFor(lvl.id);
      if (best) {
        cleared += 1;
        foundCrystals += Math.min(lvlCrystals, best.crystals ?? 0);
      }
    }

    this.add
      .text(GAME.WIDTH / 2, 42, 'Choose a Level', {
        fontFamily: GAME.FONT,
        fontSize: '36px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#091418',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .rectangle(GAME.WIDTH / 2, 82, 520, 26, 0x091418, 0.78)
      .setStrokeStyle(1, 0x4de8b4, 0.3)
      .setDepth(DEPTH.overlay - 1);

    this.add
      .text(
        GAME.WIDTH / 2,
        82,
        `Campaign: ${cleared}/${allStages.length} Cleared  ·  ◆ ${foundCrystals}/${totalCrystals} Crystals  ·  [G] AI Room`,
        {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#dbe7ff',
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    const rowYs = [194, 366];
    const cardW = 228;
    const cardH = 122;
    const gap = 24;

    WORLDS.forEach((world, worldIndex) => {
      const y = rowYs[worldIndex] ?? 194 + worldIndex * 172;
      this.add
        .text(GAME.WIDTH / 2, y - cardH / 2 - 20, world.name, {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#ffd166',
          stroke: '#091418',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);

      const slots = worldIndex === 1 ? world.levels.length + 1 : world.levels.length;
      const totalWidth = slots * cardW + (slots - 1) * gap;
      const startX = GAME.WIDTH / 2 - totalWidth / 2 + cardW / 2;

      world.levels.forEach((level, localIndex) => {
        const x = startX + localIndex * (cardW + gap);
        this.createLevelCard(level, worldIndex, x, y, cardW, cardH);
      });

      if (worldIndex === 1) {
        const aiX = startX + world.levels.length * (cardW + gap);
        this.createAiCard(worldIndex, aiX, y, cardW, cardH);
      }
    });

    this.add
      .rectangle(GAME.WIDTH / 2, GAME.HEIGHT - 28, 840, 28, 0x091117, 0.82)
      .setStrokeStyle(1, 0xffffff, 0.14)
      .setDepth(DEPTH.overlay - 1);

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 28,
        '← → ↑ ↓ select   ·   ENTER play   ·   1-5 quick play   ·   G AI room   ·   U unlock all   ·   ESC back',
        { fontFamily: GAME.MONO, fontSize: '12px', color: '#e2eeff' },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.select(0);

    this.input.keyboard?.on('keydown-LEFT', () => this.move(-1));
    this.input.keyboard?.on('keydown-A', () => this.move(-1));
    this.input.keyboard?.on('keydown-RIGHT', () => this.move(1));
    this.input.keyboard?.on('keydown-D', () => this.move(1));
    this.input.keyboard?.on('keydown-UP', () => this.moveRow(-1));
    this.input.keyboard?.on('keydown-W', () => this.moveRow(-1));
    this.input.keyboard?.on('keydown-DOWN', () => this.moveRow(1));
    this.input.keyboard?.on('keydown-S', () => this.moveRow(1));
    this.input.keyboard?.on('keydown-ENTER', () => this.activateSelected());
    this.input.keyboard?.on('keydown-SPACE', () => this.activateSelected());
    this.input.keyboard?.on('keydown-G', () => void this.launchAiCipherRoom());
    this.input.keyboard?.on('keydown-U', () => {
      audio.unlock();
      audio.play('checkpoint');
      save.unlockAll(WORLDS.flatMap((w) => w.levels.map((l) => l.id)));
      this.scene.restart();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start(SCENES.TITLE));
    this.input.keyboard?.on('keydown-M', () => {
      audio.unlock();
      audio.toggleMute();
    });

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      const match = /^Digit([1-9])$/.exec(event.code);
      if (!match) return;
      const index = Number(match[1]) - 1;
      const levelCards = this.cards.filter((c) => c.kind === 'level');
      if (index < levelCards.length) {
        const targetIndex = this.cards.indexOf(levelCards[index]);
        if (targetIndex >= 0) {
          this.select(targetIndex);
          this.activateSelected();
        }
      }
    });
  }

  private createLevelCard(
    level: LevelDef,
    row: number,
    x: number,
    y: number,
    width: number,
    height: number,
  ): void {
    const unlocked = save.isUnlocked(level.id);
    const totalCrystals = (level.objects ?? []).filter((o) => o.type === 'crystal').length;

    const frame = this.add.rectangle(0, 0, width, height, 0x13202a, 0.94).setOrigin(0.5);
    frame.setStrokeStyle(2, 0xffffff, 0.22);

    const number = this.add
      .text(-width / 2 + 12, -height / 2 + 10, level.id, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#9fb4cc',
      })
      .setOrigin(0, 0);

    const themeLabel = this.add
      .text(width / 2 - 12, -height / 2 + 10, (level.theme ?? 'meadow').toUpperCase(), {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        color: '#4de8b4',
      })
      .setOrigin(1, 0);

    const name = this.add
      .text(0, -14, level.name, {
        fontFamily: GAME.FONT,
        fontSize: '19px',
        fontStyle: 'bold',
        color: unlocked ? '#ffffff' : '#7d8ea6',
        align: 'center',
        wordWrap: { width: width - 24 },
      })
      .setOrigin(0.5);

    const best = save.bestFor(level.id);
    const timeLabel =
      best?.bestTimeMs && best.bestTimeMs > 0 ? ` · ${(best.bestTimeMs / 1000).toFixed(1)}s` : '';
    const crystalLabel =
      totalCrystals > 0 ? ` · ◆${best?.crystals ?? 0}/${totalCrystals}` : '';

    const stats = this.add
      .text(
        0,
        18,
        best ? `${best.coins}c · ${best.score}pt${crystalLabel}${timeLabel}` : 'not played yet',
        {
          fontFamily: GAME.MONO,
          fontSize: '11px',
          color: '#b9c9dd',
          align: 'center',
        },
      )
      .setOrigin(0.5);

    const badge = this.add
      .text(best?.rank ? -24 : 0, height / 2 - 18, unlocked ? 'PLAY' : 'LOCKED', {
        fontFamily: GAME.FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: unlocked ? '#7ef2d0' : '#f28b82',
      })
      .setOrigin(0.5);

    const children: Phaser.GameObjects.GameObject[] = [frame, number, themeLabel, name, stats, badge];
    if (best?.rank) {
      const rankPill = this.add
        .text(width / 2 - 14, height / 2 - 18, `RANK ${best.rank}`, {
          fontFamily: GAME.MONO,
          fontSize: '11px',
          fontStyle: 'bold',
          color: RANK_COLORS[best.rank],
        })
        .setOrigin(1, 0.5);
      children.push(rankPill);
    }

    const container = this.add.container(x, y, children).setDepth(DEPTH.overlay);
    container.setSize(width, height);
    container.setInteractive({ useHandCursor: true });

    const cardIndex = this.cards.length;
    container.on('pointerover', () => this.select(cardIndex));
    container.on('pointerdown', () => {
      this.select(cardIndex);
      this.activateSelected();
    });

    this.cards.push({ kind: 'level', level, row, container, frame, badge, locked: !unlocked });
  }

  private createAiCard(row: number, x: number, y: number, width: number, height: number): void {
    const frame = this.add.rectangle(0, 0, width, height, 0x162436, 0.94).setOrigin(0.5);
    frame.setStrokeStyle(2, 0x5ce1e6, 0.55);

    const tag = this.add
      .text(0, -height / 2 + 12, 'TRACK E · AI / SEEDED', {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        color: '#5ce1e6',
      })
      .setOrigin(0.5, 0);

    const name = this.add
      .text(0, -10, 'AI Cipher Room', {
        fontFamily: GAME.FONT,
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    const desc = this.add
      .text(0, 17, 'Dynamic layout + offline fallback', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#b9c9dd',
      })
      .setOrigin(0.5);

    const badge = this.add
      .text(0, height / 2 - 18, 'GENERATE [G]', {
        fontFamily: GAME.FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffd166',
      })
      .setOrigin(0.5);

    const container = this.add
      .container(x, y, [frame, tag, name, desc, badge])
      .setDepth(DEPTH.overlay);
    container.setSize(width, height);
    container.setInteractive({ useHandCursor: true });

    const cardIndex = this.cards.length;
    container.on('pointerover', () => this.select(cardIndex));
    container.on('pointerdown', () => {
      this.select(cardIndex);
      this.activateSelected();
    });

    this.cards.push({ kind: 'ai', row, container, frame, badge, locked: false });
  }

  private select(index: number): void {
    if (this.cards.length === 0) return;
    this.selected = (index + this.cards.length) % this.cards.length;
    this.cards.forEach((card, i) => {
      const active = i === this.selected;
      const baseColor = card.kind === 'ai' ? 0x162436 : 0x13202a;
      const activeColor = card.kind === 'ai' ? 0x1d334d : 0x1d3142;
      const strokeColor = active ? 0xffd166 : card.kind === 'ai' ? 0x5ce1e6 : 0xffffff;
      card.frame.setStrokeStyle(active ? 3 : 2, strokeColor, active ? 0.98 : 0.25);
      card.frame.setFillStyle(active ? activeColor : baseColor, 0.96);
    });
  }

  private move(delta: number): void {
    audio.unlock();
    audio.play('ui');
    this.select(this.selected + delta);
  }

  private moveRow(deltaRow: number): void {
    const current = this.cards[this.selected];
    if (!current) return;
    const targetRow = (current.row + deltaRow + 2) % 2;
    const rowCards = this.cards.filter((c) => c.row === targetRow);
    if (rowCards.length === 0) return;
    const sameRowCards = this.cards.filter((c) => c.row === current.row);
    const posInRow = sameRowCards.indexOf(current);
    const targetCard = rowCards[Math.min(posInRow, rowCards.length - 1)];
    const targetIdx = this.cards.indexOf(targetCard);
    if (targetIdx >= 0) {
      audio.unlock();
      audio.play('ui');
      this.select(targetIdx);
    }
  }

  private activateSelected(): void {
    if (this.generatingAi) return;
    const card = this.cards[this.selected];
    if (!card) return;

    audio.unlock();
    if (card.kind === 'ai') {
      void this.launchAiCipherRoom();
      return;
    }

    if (!card.level) return;
    if (card.locked) {
      audio.play('hurt');
      this.cameras.main.shake(120, 0.004);
      return;
    }

    audio.play('ui');
    gameState.startRun(card.level.id);
    this.scene.start(SCENES.GAME, { levelId: card.level.id });
  }

  private async launchAiCipherRoom(): Promise<void> {
    if (this.generatingAi) return;
    this.generatingAi = true;
    audio.unlock();
    audio.play('ui');

    const aiCard = this.cards.find((c) => c.kind === 'ai');
    aiCard?.badge?.setText('DECRYPTING...').setColor('#7ef2d0');

    try {
      const seed = Math.floor(100 + Math.random() * 900);
      const { level, source } = await generateCipherRoom(seed);
      if (!this.scene.isActive()) return;
      registerLevel(level);
      gameState.startRun(level.id);
      this.scene.start(SCENES.GAME, { levelId: level.id, aiSource: source });
    } finally {
      this.generatingAi = false;
    }
  }
}
