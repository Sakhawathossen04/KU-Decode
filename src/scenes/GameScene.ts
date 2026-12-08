import Phaser from 'phaser';
import { generateAdaptiveHint, generateAiNpcDialogue, isAiConfigured } from '@/ai/cipherGenerator';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TUNING } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { MUSIC } from '@/core/assets';
import { audio } from '@/core/audio';
import { createBackground } from '@/core/background';
import { bus } from '@/core/EventBus';
import { spawnPopup } from '@/core/popups';
import { TEX } from '@/core/textures';
import { createPlayer } from '@/content/player';
import type { Checkpoint } from '@/entities/Checkpoint';
import type { Coin } from '@/entities/Coin';
import type { CrumblePlatform } from '@/entities/CrumblePlatform';
import type { DashCrystal } from '@/entities/DashCrystal';
import type { DataCrystal } from '@/entities/DataCrystal';
import type { Enemy } from '@/entities/Enemy';
import type { Heart } from '@/entities/Heart';
import type { MovingPlatform } from '@/entities/MovingPlatform';
import type { Npc } from '@/entities/Npc';
import type { Player } from '@/entities/Player';
import type { Spring } from '@/entities/Spring';
import type { Switch } from '@/entities/SwitchGate';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { LevelManager } from '@/systems/LevelManager';
import { computeClearRank, save } from '@/systems/SaveManager';
import { TuningPanel } from '@/ui/TuningPanel';
import type { LevelDef, RunResult } from '@/types';

export interface WorldGroups {
  coins: Phaser.Physics.Arcade.Group;
  crystals: Phaser.Physics.Arcade.Group;
  hearts: Phaser.Physics.Arcade.Group;
  enemies: Phaser.Physics.Arcade.Group;
  npcs: Phaser.Physics.Arcade.StaticGroup;
  springs: Phaser.Physics.Arcade.StaticGroup;
  hazards: Phaser.Physics.Arcade.StaticGroup;
  checkpoints: Phaser.Physics.Arcade.StaticGroup;
  switches: Phaser.Physics.Arcade.StaticGroup;
  gates: Phaser.Physics.Arcade.StaticGroup;
  crumblePlatforms: Phaser.Physics.Arcade.StaticGroup;
  refills: Phaser.Physics.Arcade.StaticGroup;
  platforms: Phaser.Physics.Arcade.Group;
}

interface GameSceneData {
  levelId?: string;
  aiSource?: 'ai' | 'fallback';
}

/**
 * Main gameplay scene: builds the themed world, manages physics, collisions,
 * checkpoints, stomp combos, floating popups, hitstop juice, boss encounters,
 * and non-blocking AI hooks.
 */
export class GameScene extends Phaser.Scene {
  groups!: WorldGroups;
  level!: LevelManager;
  player!: Player;
  levelDef!: LevelDef;

  private finished = false;
  private dying = false;
  private hitstopUntil = 0;
  private isAiRoom = false;
  private tuning?: TuningPanel;
  private platformPrev = new Map<MovingPlatform, { x: number; y: number }>();

  constructor() {
    super(SCENES.GAME);
  }

  create(data: GameSceneData): void {
    const levelId = data.levelId ?? gameState.currentLevelId;
    const def = getLevel(levelId);
    if (!def) {
      this.scene.start(SCENES.LEVEL_SELECT);
      return;
    }

    this.levelDef = def;
    this.finished = false;
    this.dying = false;
    this.hitstopUntil = 0;
    this.isAiRoom = Boolean(data.aiSource) || def.id.startsWith('ai-');
    this.platformPrev.clear();

    gameState.startLevel(def.id, false);
    input.clearTransient();

    this.physics.world.gravity.y = TUNING.gravity;
    this.physics.world.timeScale = gameState.assist.slowMo ? 1.25 : 1;
    this.physics.world.resume();

    const theme = resolveTheme(def.theme);
    createBackground(this, theme, (def.map[0]?.length ?? 0) * GAME.TILE_SIZE);
    audio.startMusic(theme.music ?? MUSIC.village);

    const offFerryMissed = bus.on('ferry:missed', () => {
      if (!this.finished && !this.dying) {
        bus.emit('toast', { text: 'Ferry departed! Hold Down or S at the bank to signal its return.' });
      }
    });

    this.groups = {
      coins: this.physics.add.group({ allowGravity: false }),
      crystals: this.physics.add.group({ allowGravity: false }),
      hearts: this.physics.add.group({ allowGravity: false }),
      enemies: this.physics.add.group(),
      npcs: this.physics.add.staticGroup(),
      springs: this.physics.add.staticGroup(),
      hazards: this.physics.add.staticGroup(),
      checkpoints: this.physics.add.staticGroup(),
      switches: this.physics.add.staticGroup(),
      gates: this.physics.add.staticGroup(),
      crumblePlatforms: this.physics.add.staticGroup(),
      refills: this.physics.add.staticGroup(),
      platforms: this.physics.add.group({ allowGravity: false }),
    };

    this.level = new LevelManager(this, def);
    this.level.build();
    gameState.setTotalCrystals(this.level.crystalCount);

    const spawn = gameState.checkpoint ?? this.level.tileToWorld(def.playerStart.x, def.playerStart.y);
    this.player = createPlayer(this, spawn.x, spawn.y);

    this.setupCamera();
    this.setupCollisions();

    this.scene.launch(SCENES.HUD, { levelId: def.id });
    this.scene.bringToTop(SCENES.HUD);

    bus.emit('level:started', {
      levelId: def.id,
      name: def.name,
      hint: def.hint,
      lives: gameState.lives,
      coins: gameState.coins,
      score: gameState.score,
      crystals: gameState.levelCrystals,
      totalCrystals: this.level.crystalCount,
    });

    this.scheduleAiEnhancements(data.aiSource);
    this.bindKeys();

    this.events.once('shutdown', () => {
      offFerryMissed();
      audio.stopSfx();
      this.scene.stop(SCENES.HUD);
      this.tuning?.destroy();
      this.tuning = undefined;
    });
  }

  override update(time: number, delta: number): void {
    if (!this.level || !this.player) return;

    this.physics.world.gravity.y = TUNING.gravity;
    this.physics.world.timeScale = gameState.assist.slowMo ? 1.25 : 1;

    if (time < this.hitstopUntil) {
      this.physics.world.pause();
      return;
    } else if (this.physics.world.isPaused && !this.scene.isPaused()) {
      this.physics.world.resume();
    }

    if (this.finished || this.dying) return;

    const effectiveDelta = gameState.assist.slowMo ? delta * 0.8 : delta;
    gameState.addElapsed(delta);
    this.player.update(time, effectiveDelta);
    this.carryRiders();

    if (this.player.y > this.level.heightPx + 120) this.killPlayer();
  }

  /* ------------------------------------------------------------- setup */

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.level.widthPx, Math.max(this.level.heightPx, GAME.HEIGHT));
    cam.startFollow(this.player, true, 0.14, 0.14);
    cam.setDeadzone(150, 90);
    cam.fadeIn(220, 0, 0, 0);
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.level.solids);
    this.physics.add.collider(
      this.player,
      this.level.oneways,
      undefined,
      () => !this.player.isDropThroughActive(this.time.now),
    );
    this.physics.add.collider(this.player, this.groups.platforms);
    this.physics.add.collider(this.player, this.groups.gates);
    this.physics.add.collider(this.player, this.groups.crumblePlatforms, (_p, obj) => {
      const plat = obj as CrumblePlatform;
      if (this.player.body.blocked.down && this.player.body.bottom <= plat.body.top + 10) {
        plat.triggerStep();
      }
    });

    this.physics.add.collider(this.groups.enemies, this.level.solids);
    this.physics.add.collider(this.groups.enemies, this.level.oneways);
    this.physics.add.collider(this.groups.enemies, this.groups.platforms);
    this.physics.add.collider(this.groups.enemies, this.groups.gates);
    this.physics.add.collider(this.groups.enemies, this.groups.crumblePlatforms);
    this.physics.add.collider(this.groups.enemies, this.groups.enemies);

    this.physics.add.overlap(this.player, this.groups.coins, (_p, object) => {
      this.handleCoin(object as Coin);
    });

    this.physics.add.overlap(this.player, this.groups.crystals, (_p, object) => {
      this.handleCrystal(object as DataCrystal);
    });

    this.physics.add.overlap(this.player, this.groups.hearts, (_p, object) => {
      this.handleHeart(object as Heart);
    });

    this.physics.add.overlap(this.player, this.groups.checkpoints, (_p, object) => {
      const cp = object as Checkpoint;
      if (cp.activate()) {
        this.burst(cp.x, cp.y - 28, 0x4de8b4, 10);
        spawnPopup(this, cp.x, cp.y - 46, 'CHECKPOINT!', '#7ef2d0', 12);
      }
    });

    this.physics.add.overlap(this.player, this.groups.switches, (_p, object) => {
      const sw = object as Switch;
      if (sw.press()) {
        this.burst(sw.x, sw.y, 0x4de8b4, 8);
        spawnPopup(this, sw.x, sw.y - 24, `GATE [${sw.channel.toUpperCase()}] OPEN!`, '#4de8b4', 12);
      }
    });

    this.physics.add.overlap(this.player, this.groups.refills, (_p, object) => {
      const orb = object as DashCrystal;
      if (!orb.canTrigger()) return;
      orb.trigger();
      this.player.refillAbilities(true);
      audio.play('doubleJump');
      this.burst(orb.x, orb.y, 0x38bdf8, 8);
      spawnPopup(this, orb.x, orb.y - 16, 'DASH READY', '#38bdf8', 11);
    });

    this.physics.add.overlap(this.player, this.groups.enemies, (_p, object) => {
      this.handleEnemy(object as Enemy);
    });

    this.physics.add.overlap(this.player, this.groups.hazards, () => {
      this.killPlayer();
    });

    this.physics.add.overlap(this.player, this.groups.springs, (_p, object) => {
      this.handleSpring(object as Spring);
    });

    this.physics.add.overlap(this.player, this.groups.npcs, (_p, object) => {
      (object as Npc).talk(this.time.now);
    });

    if (this.level.goal) {
      this.physics.add.overlap(this.player, this.level.goal, () => {
        this.completeLevel();
      });
    }
  }

  private bindKeys(): void {
    this.input.keyboard?.on('keydown-ESC', () => this.pauseGame());
    this.input.keyboard?.on('keydown-P', () => this.pauseGame());
    this.input.keyboard?.on('keydown-M', () => {
      audio.unlock();
      audio.toggleMute();
    });
    this.input.keyboard?.on('keydown-R', () => {
      if (this.finished || this.dying) return;
      gameState.restartCurrentLevel();
      this.scene.restart({ levelId: this.levelDef.id });
    });
    this.input.keyboard?.on('keydown-BACKTICK', () => {
      if (!this.tuning) this.tuning = new TuningPanel(this);
      this.tuning.toggle();
    });
  }

  /* ------------------------------------------------------- AI enhancements */

  private scheduleAiEnhancements(aiSource?: 'ai' | 'fallback'): void {
    if (aiSource === 'ai') {
      this.time.delayedCall(450, () => {
        bus.emit('toast', { text: 'AI Cipher Room generated & validated!' });
      });
    } else if (aiSource === 'fallback') {
      this.time.delayedCall(450, () => {
        bus.emit('toast', { text: 'AI gateway offline — running deterministic Seeded Cipher Room!' });
      });
    }

    if (!isAiConfigured()) {
      if (gameState.levelDeaths >= 2 && !aiSource) {
        void generateAdaptiveHint(
          this.levelDef.name,
          this.levelDef.theme,
          gameState.levelDeaths,
        ).then((tip) => {
          if (!this.finished && this.scene.isActive()) {
            bus.emit('toast', { text: tip });
          }
        });
      }
      return;
    }

    for (const child of this.groups.npcs.getChildren()) {
      const npc = child as Npc;
      void generateAiNpcDialogue(
        npc.npcName,
        this.levelDef.name,
        this.levelDef.theme,
        gameState.lives,
        gameState.levelCrystals,
      ).then((lines) => {
        if (lines && npc.active && !this.finished) {
          npc.setLines(lines);
        }
      });
    }

    if (gameState.levelDeaths >= 2 && !aiSource) {
      void generateAdaptiveHint(
        this.levelDef.name,
        this.levelDef.theme,
        gameState.levelDeaths,
      ).then((tip) => {
        if (!this.finished && this.scene.isActive()) {
          bus.emit('toast', { text: tip });
        }
      });
    }
  }

  /* ------------------------------------------------------- interaction */

  private handleCoin(coin: Coin): void {
    if (!coin.collect()) return;
    gameState.addCoin(coin.bonusScore);
    audio.play('coin');
    this.burst(coin.x, coin.y, 0xffd166, 6);
    spawnPopup(this, coin.x, coin.y - 10, `+${10 + coin.bonusScore}`, '#ffd166', 12);
  }

  private handleCrystal(crystal: DataCrystal): void {
    if (!crystal.collect()) return;
    gameState.addCrystal();
    audio.play('crystal');
    this.burst(crystal.x, crystal.y, 0x4de8b4, 14);
    spawnPopup(this, crystal.x, crystal.y - 14, '+50 CRYSTAL', '#4de8b4', 13);
    bus.emit('toast', {
      text: `Data Crystal ${gameState.levelCrystals}/${this.level.crystalCount} decrypted!`,
    });
  }

  private handleHeart(heart: Heart): void {
    if (!heart.collect()) return;
    const healed = gameState.healLife();
    audio.play('heal');
    this.burst(heart.x, heart.y, 0xff8ba5, 10);
    spawnPopup(this, heart.x, heart.y - 14, healed ? '+1 HEART ♥' : '+25 FULL', '#ff8ba5', 13);
  }

  private handleEnemy(enemy: Enemy): void {
    if (!enemy.alive) return;

    const player = this.player;
    const stomping = player.body.velocity.y > 35 && player.body.bottom <= enemy.body.top + 20;

    if (stomping) {
      const outcome = enemy.onStomp(this.time.now);
      if (outcome === 'shielded') {
        player.bounce(TUNING.stompBounce * 0.75);
        bus.emit('toast', { text: 'Shielded! Wait for its crimson shield to drop!' });
        spawnPopup(this, enemy.x, enemy.y - 26, 'SHIELDED!', '#ff4d6d', 13);
        this.burst(enemy.x, enemy.y - 12, 0xff4d6d, 8);
        return;
      }

      const combo = gameState.nextCombo();
      const mult = Math.min(4, combo);
      player.bounce();

      if (outcome === 'killed') {
        const gained = enemy.points * mult;
        gameState.addScore(gained);
        audio.play('stomp', combo);
        this.burst(enemy.x, enemy.y, 0x9a6cff, 10);
        const label = combo > 1 ? `+${gained} (${combo}x!)` : `+${gained}`;
        spawnPopup(this, enemy.x, enemy.y - 18, label, combo > 1 ? '#5ce1e6' : '#ffd166', combo > 1 ? 14 : 12);
      } else {
        const gained = 120 * mult;
        gameState.addScore(gained);
        this.burst(enemy.x, enemy.y, 0x5ce1e6, 10);
        spawnPopup(this, enemy.x, enemy.y - 22, `HIT! +${gained}`, '#5ce1e6', 14);
      }

      this.hitstopUntil = this.time.now + 38;
      this.cameras.main.shake(75, 0.004);
      return;
    }

    if (!player.hurt(enemy.x, this.time.now)) return;
    this.hitstopUntil = this.time.now + 45;
    this.burst(player.x, player.y, 0xff6b6b, 6);
    this.cameras.main.shake(90, 0.006);
    if (!gameState.loseLife()) this.gameOver();
  }

  private handleSpring(spring: Spring): void {
    const player = this.player;
    if (player.body.velocity.y < -50 || !spring.canTrigger()) return;
    spring.trigger();
    player.springBounce();
    this.burst(spring.x, spring.y - 8, 0xff8ba5, 7);
  }

  /* ------------------------------------------------------------- state */

  private killPlayer(): void {
    if (this.dying || this.finished) return;
    this.dying = true;

    audio.stopSfx();
    this.player.kill();
    const alive = gameState.loseLife();
    this.cameras.main.shake(140, 0.009);

    this.time.delayedCall(760, () => {
      if (alive) this.scene.restart({ levelId: this.levelDef.id });
      else this.gameOver();
    });
  }

  private gameOver(): void {
    if (this.finished) return;
    audio.play('gameover');
    this.time.delayedCall(120, () => this.finishRun('gameover'));
  }

  private completeLevel(): void {
    if (this.finished || this.dying) return;
    this.finished = true;

    this.player.body.setVelocity(0, 0);
    this.player.body.enable = false;
    audio.play('complete');

    const timeMs = Math.round(gameState.levelElapsedMs);
    const rank = computeClearRank({
      crystals: gameState.levelCrystals,
      totalCrystals: this.level.crystalCount,
      deaths: gameState.levelDeaths,
      timeMs,
    });

    save.recordBest(this.levelDef.id, {
      coins: gameState.levelCoins,
      score: gameState.score,
      crystals: gameState.levelCrystals,
      bestTimeMs: timeMs,
      rank,
    });

    const next = nextLevel(this.levelDef.id);
    if (next) save.unlock(next.id);

    bus.emit('level:complete', {
      levelId: this.levelDef.id,
      coins: gameState.levelCoins,
      score: gameState.score,
      lives: gameState.lives,
    });

    this.burst(this.player.x, this.player.y - 24, 0x4de8b4, 22);
    this.cameras.main.flash(180, 255, 255, 255);

    this.time.delayedCall(550, () => this.finishRun('complete', rank));
  }

  private finishRun(outcome: RunResult['outcome'], rank?: RunResult['rank']): void {
    if (this.finished && outcome === 'gameover') return;
    this.finished = true;

    const result: RunResult = {
      outcome,
      levelId: this.levelDef.id,
      coins: gameState.coins,
      levelCoins: gameState.levelCoins,
      crystals: gameState.levelCrystals,
      totalCrystals: this.level.crystalCount,
      score: gameState.score,
      lives: outcome === 'gameover' ? 0 : gameState.lives,
      timeMs: Math.round(gameState.levelElapsedMs),
      deaths: gameState.levelDeaths,
      maxCombo: gameState.maxCombo,
      rank,
      isAiRoom: this.isAiRoom,
      isCampaignFinale: outcome === 'complete' && this.levelDef.id === '3-3',
    };

    this.scene.stop(SCENES.HUD);
    this.scene.start(SCENES.RESULT, result);
  }

  private pauseGame(): void {
    if (this.finished || this.dying) return;
    this.scene.pause();
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelDef.id });
  }

  /* -------------------------------------------------------- platform ride */

  private carryRiders(): void {
    const body = this.player.body;
    const seen = new Set<MovingPlatform>();

    for (const child of this.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      const platformBody = platform.body;
      if (!platformBody || !platformBody.enable) continue;

      seen.add(platform);
      const prev = this.platformPrev.get(platform);
      const dx = prev ? platform.x - prev.x : 0;
      const dy = prev ? platform.y - prev.y : 0;
      this.platformPrev.set(platform, { x: platform.x, y: platform.y });
      if (dx === 0 && dy === 0) continue;

      const withinX = body.right > platformBody.left && body.left < platformBody.right;
      const nearTop = Math.abs(body.bottom - platformBody.top) <= 12;
      const riding = body.blocked.down || (dy > 0 && body.velocity.y >= -10 && nearTop);
      if (!withinX || !nearTop || !riding) continue;

      this.player.x += dx;
      this.player.y += dy;
    }

    for (const platform of this.platformPrev.keys()) {
      if (!seen.has(platform)) this.platformPrev.delete(platform);
    }
  }

  /* ------------------------------------------------------------ effects */

  private burst(x: number, y: number, tint: number, quantity: number): void {
    const emitter = this.add.particles(x, y, TEX.particle, {
      speed: { min: 60, max: 190 },
      angle: { min: 200, max: 340 },
      lifespan: 420,
      gravityY: 520,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(quantity);
    this.time.delayedCall(700, () => emitter.destroy());
  }
}
