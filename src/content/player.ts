import { TUNING } from '@/config/physics';
import { Player } from '@/entities/Player';
import type { GameScene } from '@/scenes/GameScene';

export interface PlayerSpec {
  texture: string;
  body: { width: number; height: number; offsetX: number; offsetY: number };
  anims: {
    idle: number[];
    run: number[];
    jump: number[];
    fall: number[];
    hurt: number[];
  };
  runFrameRate: number;
}

export const PLAYER_SPEC: PlayerSpec = {
  texture: 'hero',
  body: { width: 16, height: 24, offsetX: 8, offsetY: 5 },
  anims: {
    idle: [0],
    run: [1, 2, 3, 4],
    jump: [5],
    fall: [6],
    hurt: [7],
  },
  runFrameRate: 12,
};

/**
 * Custom Decodify hero: pairs crisp ground control with a variable-strength
 * mid-air double jump (`tryAirJump`) and dash-refill chaining.
 */
class ForestHero extends Player {
  private airJumps = 1;

  protected override onRefillAbilities(): void {
    this.airJumps = 1;
  }

  protected override tryAirJump(): boolean {
    if (this.airJumps <= 0) return false;
    this.airJumps -= 1;
    this.body.setVelocityY(-TUNING.jumpVelocity * TUNING.doubleJumpRatio);
    return true;
  }
}

export function createPlayer(scene: GameScene, x: number, y: number): Player {
  return new ForestHero(scene, x, y, PLAYER_SPEC);
}
