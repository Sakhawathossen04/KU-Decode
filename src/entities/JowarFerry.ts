import { DEPTH, GAME } from '@/config/game';
import { ART } from '@/core/assets';
import { audio } from '@/core/audio';
import { bus } from '@/core/EventBus';
import { spawnPopup } from '@/core/popups';
import { TEX } from '@/core/textures';
import { MovingPlatform } from '@/entities/MovingPlatform';
import { ferryPosition, WARNING_MS } from '@/systems/FerrySchedule';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import type { GameScene } from '@/scenes/GameScene';

export interface FerryOptions {
  /** Horizontal crossing distance in tiles. */
  dx?: number;
  /** Crossing speed in px/s. */
  speed?: number;
}

/**
 * Timed river ferry (`ferry.jowar`) inspired by Khulna's Rupsha ghat crossings.
 *
 * - Cruises smoothly across a chasm/river span with gold (`BOARD`) and coral
 *   (`LAST CALL`) dock lamps on both banks.
 * - Players holding Down / `S` at the opposite dock can signal the ferry to
 *   hurry its countdown cleanly without overlapping sounds.
 */
export class JowarFerry extends MovingPlatform {
  boardingRemaining = 0;
  currentPhase: 'BOARD' | 'LAST CALL' | 'CROSSING' | 'RETURNING' = 'BOARD';

  private hasRider = false;
  private firstCrossingDone = false;
  private missedTriggered = false;
  private dockLamps: Phaser.GameObjects.Graphics;

  constructor(scene: GameScene, x: number, y: number, options: FerryOptions = {}) {
    // Pass dx=0 to MovingPlatform so our schedule drives exact ferry motion.
    super(scene, x, y, { dx: 0, dy: 0 });
    if (scene.textures.exists(ART.ferryArt)) {
      this.setTexture(ART.ferryArt);
    } else {
      this.setTexture(TEX.platform);
    }

    const dxTiles = Number(options.dx ?? 8);
    const speed = Math.max(35, Number(options.speed ?? 78));
    const distance = dxTiles * GAME.TILE_SIZE;
    const travelMs = Math.max(400, (Math.abs(distance) / speed) * 1000);

    const badge = scene.add
      .text(x, y - 40, '', {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#f8e9cc',
        backgroundColor: '#0b1824d8',
        padding: { x: 6, y: 2 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.platforms + 2);

    this.dockLamps = scene.add.graphics().setDepth(DEPTH.platforms - 1);
    this.paintLamps(x, y, 'BOARD', distance);

    let elapsed = 0;
    let previous = '';

    const onPreUpdate = (_time: number, delta: number) => {
      if (!this.active) return;
      elapsed += delta;
      let state = ferryPosition(elapsed, travelMs);

      // Signal mechanic: holding Down/S near the waiting dock expedites boarding.
      if (state.docked && state.remaining > WARNING_MS && scene.player?.body?.blocked.down && input.down) {
        const activeBank = state.returning ? x + distance : x;
        if (Math.abs(scene.player.x - activeBank) < 110 && Math.abs(scene.player.y - y) < 88) {
          elapsed += state.remaining - WARNING_MS;
          state = ferryPosition(elapsed, travelMs);
        }
      }

      this.boardingRemaining = state.remaining;
      const phase: 'BOARD' | 'LAST CALL' | 'CROSSING' | 'RETURNING' = state.docked
        ? state.remaining <= WARNING_MS
          ? 'LAST CALL'
          : 'BOARD'
        : state.returning
          ? 'RETURNING'
          : 'CROSSING';

      if (phase !== previous) {
        const playerNear = scene.player ? Math.abs(scene.player.x - this.x) < 340 : false;
        if (previous && playerNear) {
          if (phase === 'BOARD') {
            audio.play(previous === 'RETURNING' ? 'ferryArrive' : 'ferryBell');
          } else if (phase === 'LAST CALL') {
            audio.play('ferryLastcall');
          } else if (phase === 'CROSSING') {
            audio.play('ferryDepart');
          }
        }

        if (previous === 'BOARD' && phase === 'CROSSING') {
          this.checkMissed(scene, x, y, distance);
        }
        if (previous === 'CROSSING' && phase === 'RETURNING' && this.hasRider && !this.firstCrossingDone) {
          this.firstCrossingDone = true;
          bus.emit('ferry:crossed', { levelId: scene.levelDef.id, first: true });
        }

        this.setTint(phase === 'LAST CALL' ? 0xf59e8b : state.docked ? 0xf8d9a0 : 0xa5e8e8);
        this.paintLamps(x, y, phase, distance);
        this.currentPhase = phase;
        previous = phase;
      }

      this.x = x + state.position * distance;
      badge.setPosition(this.x, y - 40);
      if (state.docked) {
        const sec = Math.max(1, Math.ceil(state.remaining / 1000));
        badge.setText(phase === 'LAST CALL' ? `LAST CALL ${sec}s` : `BOARD ${sec}s`);
        badge.setColor(phase === 'LAST CALL' ? '#ff9b85' : '#ffd166');
      } else {
        badge.setText(phase === 'CROSSING' ? 'CROSSING →' : '← RETURNING');
        badge.setColor('#7ef2d0');
      }

      this.trackRider(scene);
    };

    onPreUpdate(0, 0);
    scene.events.on('preupdate', onPreUpdate);
    this.once('destroy', () => {
      scene.events.off('preupdate', onPreUpdate);
      badge.destroy();
      this.dockLamps.destroy();
    });
  }

  private checkMissed(scene: GameScene, x: number, y: number, distance: number): void {
    if (this.hasRider || this.missedTriggered || !scene.player) return;
    const nearStart = Math.abs(scene.player.x - x) < 260;
    const nearFar = Math.abs(scene.player.x - (x + distance)) < 260;
    if ((nearStart || nearFar) && Math.abs(scene.player.y - y) < 120) {
      this.missedTriggered = true;
      bus.emit('ferry:missed', { levelId: scene.levelDef.id });
    }
  }

  private trackRider(scene: GameScene): void {
    const player = scene.player;
    const body = player?.body;
    if (!player || !body) return;

    const riding =
      body.blocked.down &&
      Math.abs(body.bottom - this.body.top) <= 8 &&
      body.right > this.body.left &&
      body.left < this.body.right;

    if (riding && !this.hasRider) {
      const perfect = this.boardingRemaining > 0 && this.boardingRemaining <= WARNING_MS + 350;
      if (perfect && !this.firstCrossingDone) {
        gameState.addScore(100);
        spawnPopup(scene, this.x, this.y - 54, '+100 PERFECT BOARDING!', '#ffd166', 13);
      }
      bus.emit('ferry:boarded', { perfect });
    }
    this.hasRider = riding;
  }

  private paintLamps(
    x: number,
    y: number,
    phase: 'BOARD' | 'LAST CALL' | 'CROSSING' | 'RETURNING',
    distance: number,
  ): void {
    const g = this.dockLamps;
    g.clear();
    const nearX = x - 36;
    const farX = x + distance + 36;
    const dockedHere = phase === 'BOARD' || phase === 'LAST CALL';
    const color = phase === 'LAST CALL' ? 0xef8770 : phase === 'BOARD' ? 0xffd166 : 0x537e82;

    for (const lx of [nearX, farX]) {
      g.fillStyle(0x3a2e2b, 1);
      g.fillRect(lx - 2, y - 42, 4, 42);
      g.fillStyle(color, dockedHere ? 0.95 : 0.35);
      g.fillCircle(lx, y - 46, 5);
      if (dockedHere) {
        g.fillStyle(color, 0.22);
        g.fillCircle(lx, y - 46, 11);
      }
    }
  }
}
