import { registerEntity } from '@/core/Registry';
import { Checkpoint } from '@/entities/Checkpoint';
import { Coin } from '@/entities/Coin';
import { CrumblePlatform } from '@/entities/CrumblePlatform';
import { DashCrystal } from '@/entities/DashCrystal';
import { DataCrystal } from '@/entities/DataCrystal';
import { Goal } from '@/entities/Goal';
import { Heart } from '@/entities/Heart';
import { JowarFerry } from '@/entities/JowarFerry';
import { MovingPlatform } from '@/entities/MovingPlatform';
import { Npc } from '@/entities/Npc';
import { LaserGate, Switch } from '@/entities/SwitchGate';
import { Drone } from '@/entities/enemies/Drone';
import { Sentinel } from '@/entities/enemies/Sentinel';
import { Stalker } from '@/entities/enemies/Stalker';
import { Walker } from '@/entities/enemies/Walker';

/**
 * Every object in a level JSON is created by a factory registered here.
 */

/* ------------------------------------------------------------ built-ins */

registerEntity('coin', (scene, spec) => new Coin(scene, spec.x, spec.y));
registerEntity('enemy.walker', (scene, spec) => new Walker(scene, spec.x, spec.y));
registerEntity('goal', (scene, spec) => new Goal(scene, spec.x, spec.y));

registerEntity('platform.moving', (scene, spec) => {
  return new MovingPlatform(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 0),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 80),
  });
});

registerEntity('ferry.jowar', (scene, spec) => {
  return new JowarFerry(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 8),
    speed: Number(spec.speed ?? 78),
  });
});

registerEntity('npc.keeper', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Keeper'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : [],
    texture: typeof spec.texture === 'string' ? spec.texture : undefined,
  });
});

/* --------------------------------------------------- Cou_BlackForest cast */

registerEntity('checkpoint', (scene, spec) => new Checkpoint(scene, spec.x, spec.y));
registerEntity('crystal', (scene, spec) => new DataCrystal(scene, spec.x, spec.y));
registerEntity('heart', (scene, spec) => new Heart(scene, spec.x, spec.y));
registerEntity('dash.refill', (scene, spec) => new DashCrystal(scene, spec.x, spec.y));
registerEntity('platform.crumble', (scene, spec) => new CrumblePlatform(scene, spec.x, spec.y));

registerEntity('switch', (scene, spec) => {
  const channel = typeof spec.channel === 'string' ? spec.channel : 'a';
  return new Switch(scene, spec.x, spec.y, channel);
});

registerEntity('gate', (scene, spec) => {
  const channel = typeof spec.channel === 'string' ? spec.channel : 'a';
  return new LaserGate(scene, spec.x, spec.y, channel);
});

registerEntity('enemy.drone', (scene, spec) => {
  const range = typeof spec.range === 'number' ? spec.range : 4;
  return new Drone(scene, spec.x, spec.y, range);
});

registerEntity('enemy.stalker', (scene, spec) => new Stalker(scene, spec.x, spec.y));
registerEntity('enemy.sentinel', (scene, spec) => {
  return new Sentinel(scene, spec.x, spec.y, {
    name: typeof spec.name === 'string' ? spec.name : undefined,
    hp: typeof spec.hp === 'number' ? spec.hp : undefined,
  });
});

registerEntity('npc.vesper', (scene, spec) => {
  const defaultLines = [
    'The BlackForest encrypts every path ahead.',
    'Press Shift or X to Air Dash across wide chasms.',
    'Watch for red Stalker eyes in the dark.',
  ];
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Vesper'),
    lines: Array.isArray(spec.lines) && spec.lines.length > 0 ? spec.lines.map(String) : defaultLines,
  }).setTint(0x7ef2d0);
});

registerEntity('npc.cipher', (scene, spec) => {
  const defaultLines = [
    'Only the Vault Sentinel holds the final decryption lock.',
    'Wait for its red shield to drop before you stomp!',
    'Three hits will shatter its core.',
  ];
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Cipher'),
    lines: Array.isArray(spec.lines) && spec.lines.length > 0 ? spec.lines.map(String) : defaultLines,
  }).setTint(0xc084fc);
});
