import { aiConfig, ask, askLines } from '@/ai/client';
import { seededRandom } from '@/utils/math';
import { validateLevel } from '@/utils/validateLevel';
import type { LevelDef, SpawnSpec, ThemeName } from '@/types';

export interface CipherRoomResult {
  level: LevelDef;
  source: 'ai' | 'fallback';
}

/**
 * True when an AI key or custom endpoint is explicitly configured (e.g. via
 * `.env.local`). Prevents automatic level-load calls from logging 502/404
 * console errors in offline environments where no local gateway is running.
 */
export function isAiConfigured(): boolean {
  const cfg = aiConfig();
  return cfg.apiKey.length > 0 || cfg.baseUrl !== '/llm/v1';
}

const FALLBACK_HINTS: Record<string, string[]> = {
  meadow: [
    'Tip: Hold Jump longer for high ledges, and tap Shift/X to Air Dash!',
    'Tip: Stomp purple Walkers from above to bounce and refill your Air Dash.',
  ],
  dusk: [
    'Tip: Press S or Down on wooden platforms to drop through quickly.',
    'Tip: Touch cyan Dash Crystals mid-air to reset both Jump and Dash!',
  ],
  cave: [
    'Tip: Cracked platforms break quickly — jump and dash before they drop.',
    'Tip: Double Jump (Space twice) lets you recover above Drone patrols.',
  ],
  blackforest: [
    'Tip: Stalkers charge when you share their platform — stomp or dash over them!',
    'Tip: Step on red Terminal switches to shut down matching Laser Gates.',
  ],
  vault: [
    'Tip: The Vault Sentinel is immune while glowing red — wait, then stomp!',
    'Tip: Hit Checkpoints before tough gauntlets so deaths return you nearby.',
  ],
};

/**
 * Ask the LLM for 3 short contextual NPC lines. Returns null cleanly when
 * offline so the caller keeps the authored fallback dialogue.
 */
export async function generateAiNpcDialogue(
  npcName: string,
  levelName: string,
  theme: ThemeName | undefined,
  lives: number,
  crystals: number,
): Promise<string[] | null> {
  if (!(await probeGatewayFast())) return null;

  const prompt = [
    `You are ${npcName}, a guide inside the 2D platformer "Decodify".`,
    `Current stage: "${levelName}" (theme: ${theme ?? 'meadow'}).`,
    `Player status: ${lives} lives left, ${crystals} data crystals found.`,
    `Write 3 short in-character lines (max 11 words each) hinting at traps, switches, or air dashes.`,
    `Plain lines only. No numbering, no quotes.`,
  ].join('\n');

  const lines = await askLines(prompt, { temperature: 0.7 });
  if (!lines || lines.length === 0) return null;
  return lines.slice(0, 4).map((l) => l.slice(0, 72));
}

/**
 * Ask the LLM for a quick contextual death hint, falling back deterministically
 * when the endpoint is offline.
 */
export async function generateAdaptiveHint(
  levelName: string,
  theme: ThemeName | undefined,
  deaths: number,
): Promise<string> {
  const pool = FALLBACK_HINTS[theme ?? 'meadow'] ?? FALLBACK_HINTS.meadow;
  const fallback = pool[deaths % pool.length];

  if (!isAiConfigured() || !(await probeGatewayFast())) return fallback;

  const reply = await ask(
    `Player died ${deaths} times in stage "${levelName}" (theme: ${theme ?? 'meadow'}) in Decodify (controls: Jump/Double-Jump Space, Air Dash Shift/X, Drop S). Give 1 short encouraging gameplay tip in max 16 words.`,
    { temperature: 0.5 },
  );
  return reply ? reply.replace(/\s+/g, ' ').slice(0, 96) : fallback;
}

/**
 * Deterministic procedural level builder used as the offline fallback (and
 * guaranteed valid baseline) for the AI Cipher Room.
 */
export function buildSeededCipherRoom(seed = 1337): LevelDef {
  const rand = seededRandom(seed);
  const width = 44;
  const height = 13;

  const grid: string[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => '.'),
  );

  const setSolidCol = (x: number, floorRow: number) => {
    for (let y = floorRow; y < height; y++) {
      grid[y][x] = '#';
    }
  };

  // Safe starting ledge (cols 0..7)
  for (let x = 0; x < 8; x++) setSolidCol(x, 11);

  const objects: SpawnSpec[] = [
    {
      type: 'npc.cipher',
      x: 4,
      y: 10,
      name: 'Cipher',
      lines: [
        `Cipher Room #${seed} decrypted.`,
        'Use Air Dash (Shift/X) and Double Jump to cross the gaps!',
        'Grab all 3 Data Crystals before reaching the exit.',
      ],
    },
  ];

  let cursor = 8;
  let crystalsPlaced = 0;
  let checkpointPlaced = false;

  while (cursor < width - 8) {
    const gap = 2 + Math.floor(rand() * 2); // 2-3 tile gap
    if (gap === 3) {
      // Safe recovery orb above wide gaps
      objects.push({ type: 'dash.refill', x: cursor + 1, y: 9 });
    }
    cursor += gap;

    const segLen = Math.min(width - 7 - cursor, 5 + Math.floor(rand() * 4));
    if (segLen <= 2) break;

    const floorRow = rand() > 0.45 ? 10 : 11;
    for (let x = cursor; x < cursor + segLen; x++) {
      setSolidCol(x, floorRow);
    }

    // Optional elevated one-way platform + crystal
    if (segLen >= 5) {
      const platStart = cursor + 1;
      const platRow = floorRow - 3;
      for (let x = platStart; x < platStart + 3; x++) {
        grid[platRow][x] = '=';
      }
      if (crystalsPlaced < 3) {
        objects.push({ type: 'crystal', x: platStart + 1, y: platRow - 1 });
        crystalsPlaced += 1;
      } else {
        objects.push({ type: 'coin', x: platStart + 1, y: platRow - 1 });
      }
    }

    // Coins + hazard/enemy variety on the segment
    objects.push({ type: 'coin', x: cursor + 1, y: floorRow - 1 });
    objects.push({ type: 'coin', x: cursor + 2, y: floorRow - 1 });

    if (!checkpointPlaced && cursor > Math.floor(width / 2) - 4) {
      objects.push({ type: 'checkpoint', x: cursor + 1, y: floorRow - 1 });
      checkpointPlaced = true;
    } else if (segLen >= 5 && rand() > 0.35) {
      if (rand() > 0.5) {
        objects.push({ type: 'enemy.walker', x: cursor + Math.floor(segLen / 2), y: floorRow - 1 });
      } else {
        objects.push({
          type: 'enemy.drone',
          x: cursor + Math.floor(segLen / 2),
          y: floorRow - 3,
          range: 2,
        });
      }
    } else if (segLen >= 4) {
      grid[floorRow - 1][cursor + segLen - 2] = 'S';
    }

    cursor += segLen;
  }

  // Safe exit zone (last 7 cols)
  for (let x = width - 7; x < width; x++) {
    setSolidCol(x, 11);
  }
  while (crystalsPlaced < 3) {
    objects.push({ type: 'crystal', x: width - 5 - crystalsPlaced, y: 8 });
    crystalsPlaced += 1;
  }
  objects.push({ type: 'goal', x: width - 3, y: 10 });

  const themes: ThemeName[] = ['blackforest', 'vault', 'dusk'];
  const theme = themes[seed % themes.length];

  return {
    id: `ai-${seed}`,
    world: 2,
    name: `Cipher Room #${seed}`,
    theme,
    playerStart: { x: 2, y: 10 },
    legend: {
      '#': 'solid',
      '=': 'oneway',
      '^': 'spike',
      S: 'spring',
    },
    map: grid.map((row) => row.join('')),
    objects,
    hint: `Procedural Cipher Room #${seed} — reach the exit!`,
  };
}

/**
 * Generate a playable Cipher Room using the configured AI gateway, validating
 * with `validateLevel()` (retrying once on malformed output) and falling back
 * immediately to `buildSeededCipherRoom()` when offline or unreachable.
 */
export async function generateCipherRoom(seed = Math.floor(100 + Math.random() * 900)): Promise<CipherRoomResult> {
  const fallback = buildSeededCipherRoom(seed);

  if (!(await probeGatewayFast())) {
    return { level: fallback, source: 'fallback' };
  }

  const system = `You design 2D platformer levels for Decodify. Reply with one valid JSON object only, no markdown fences.
Schema:
{
  "id": "ai-${seed}",
  "world": 2,
  "name": string,
  "theme": "blackforest" | "vault" | "dusk",
  "playerStart": { "x": number, "y": number },
  "legend": { "#": "solid", "=": "oneway", "^": "spike", "S": "spring" },
  "map": string[], // exactly 13 rows, each exactly 44 chars wide
  "objects": { "type": string, "x": number, "y": number }[],
  "hint": string
}
Allowed object types: "coin", "crystal", "enemy.walker", "enemy.drone", "dash.refill", "checkpoint", "goal".
Rules:
- '.' is empty. Keep bottom rows solid ('#') at start (x 0..5, y 11..12) and near goal (x 38..43, y 11..12).
- playerStart at { "x": 2, "y": 10 }.
- Exactly one "goal" at y: 10, x: 40 or 41 on solid ground.
- Include 6-10 coins, 2-3 crystals, and 2-3 enemies.`;

  let prompt = `Create a fun, fair Cipher Room #${seed} (44x13) featuring springs, one-way platforms, and dash gaps.`;

  for (let attempt = 0; attempt < 2; attempt++) {
    const rawText = await ask(prompt, { system, temperature: 0.6 });
    if (!rawText) {
      return { level: fallback, source: 'fallback' };
    }

    const cleaned = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    try {
      const parsed = JSON.parse(cleaned) as LevelDef;
      const check = validateLevel(parsed, 'ai-room');
      const saneBounds =
        Array.isArray(parsed.map) &&
        parsed.map.length >= 10 &&
        parsed.map.length <= 20 &&
        (parsed.map[0]?.length ?? 0) >= 32 &&
        (parsed.map[0]?.length ?? 0) <= 64;

      if (check.errors.length === 0 && saneBounds) {
        return {
          level: {
            ...parsed,
            id: `ai-${seed}`,
            world: 2,
            name: parsed.name || `AI Cipher #${seed}`,
          },
          source: 'ai',
        };
      }

      prompt = `Previous JSON failed validation:\n${check.errors.join('\n')}\nFix these errors and return valid 44x13 JSON only.`;
    } catch {
      prompt = 'Previous reply was not valid JSON. Return a single valid JSON object matching the schema only.';
    }
  }

  return { level: fallback, source: 'fallback' };
}

/**
 * Fast connectivity probe so an offline/unstarted gateway falls back in <1.5s
 * instead of blocking UI for the full 25s request timeout.
 */
async function probeGatewayFast(): Promise<boolean> {
  if (typeof fetch === 'undefined') return false;
  const { baseUrl } = aiConfig();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1400);

  try {
    const res = await fetch(`${baseUrl.replace(/\/+$/, '')}/models`, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!res.ok) return false;
    const payload = (await res.json().catch(() => null)) as { offline?: boolean } | null;
    return !payload?.offline;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
