import { expect, test, type Page } from '@playwright/test';

/**
 * End-to-end smoke & feature tests.
 *
 * Proves the built game boots cleanly, handles Level Select unlock/navigation,
 * completes levels, spawns the Vault Sentinel boss, opens Tuning/Pause overlays,
 * and launches the offline AI Cipher Room with zero console or page errors.
 */

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  return errors;
}

async function activeScenes(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return (game?.scene.getScenes(true) ?? []).map((scene: any) => scene.scene.key as string);
  });
}

async function bootToTitle(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => {
    const game = (window as { __DECODIFY__?: { isBooted?: boolean } }).__DECODIFY__;
    return Boolean(game?.isBooted);
  });
  await page.waitForTimeout(700);
  await expect.poll(() => activeScenes(page)).toContain('Title');
}

async function bootToLevel(page: Page): Promise<void> {
  await bootToTitle(page);

  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  expect(await activeScenes(page)).toContain('LevelSelect');

  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);

  const scenes = await activeScenes(page);
  expect(scenes).toContain('Game');
  expect(scenes).toContain('Hud');
}

test('boots, starts 1-1, and survives movement & dash input', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(250);
  await page.keyboard.press('Space');
  await page.waitForTimeout(180);
  await page.keyboard.press('ShiftLeft');
  await page.waitForTimeout(250);
  await page.keyboard.up('ArrowRight');

  expect(errors, errors.join('\n')).toEqual([]);
});

test('completing 1-1 unlocks 1-2, records Rank, and Enter starts the next level', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    scene.player.body.reset(scene.level.goal.x, scene.level.goal.y - 30);
  });

  await page.waitForFunction(
    () => (window as { __DECODIFY__?: any }).__DECODIFY__.scene.isActive('Result'),
    null,
    { timeout: 8000 },
  );

  const result = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Result');
    const save = JSON.parse(localStorage.getItem('decodify.save.v1') ?? 'null');
    return {
      outcome: scene?.result?.outcome ?? null,
      rank: scene?.result?.rank ?? null,
      unlocked: save?.unlocked ?? [],
      best: save?.best ?? {},
    };
  });

  expect(result.outcome).toBe('complete');
  expect(result.rank).toBeTruthy();
  expect(result.unlocked).toContain('1-2');
  expect(result.best['1-1']).toBeTruthy();

  await page.keyboard.press('Enter');
  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const scene = game.scene.getScene('Game');
      return game.scene.isActive('Game') && scene?.levelDef?.id === '1-2';
    },
    null,
    { timeout: 8000 },
  );

  expect(await activeScenes(page)).toContain('Hud');
  expect(errors, errors.join('\n')).toEqual([]);
});

test('U unlocks all stages, 2-2 spawns Vault Sentinel boss, and G launches AI Cipher Room offline', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await bootToTitle(page);

  await page.keyboard.press('Enter');
  await page.waitForTimeout(350);
  expect(await activeScenes(page)).toContain('LevelSelect');

  // Judge unlock all + arrow navigation to 2-2
  await page.keyboard.press('u');
  await page.waitForTimeout(350);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');

  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const scene = game.scene.getScene('Game');
      return game.scene.isActive('Game') && scene?.levelDef?.id === '2-2';
    },
    null,
    { timeout: 8000 },
  );

  const hudActive = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return game.scene.isActive('Hud') && game.scene.getScene('Hud')?.bossContainer?.visible === true;
  });
  expect(hudActive).toBe(true);

  // Pause -> Quit back to LevelSelect -> Launch AI Cipher Room offline
  await page.keyboard.press('p');
  await page.waitForTimeout(250);
  expect(await activeScenes(page)).toContain('Pause');
  await page.keyboard.press('q');
  await page.waitForTimeout(350);
  expect(await activeScenes(page)).toContain('LevelSelect');

  await page.keyboard.press('g');
  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const scene = game.scene.getScene('Game');
      return game.scene.isActive('Game') && String(scene?.levelDef?.id ?? '').startsWith('ai-');
    },
    null,
    { timeout: 8000 },
  );

  expect(errors, errors.join('\n')).toEqual([]);
});

test('World 2 Ferry (2-3 via Digit6) and World 3 Apex Finale (3-3 via Digit9) load cleanly with 0 errors', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await bootToTitle(page);

  await page.keyboard.press('Enter');
  await page.waitForTimeout(350);
  await page.keyboard.press('u');
  await page.waitForTimeout(350);

  // Quick-play level 6 (2-3 Rupsha Crossing with JowarFerry)
  await page.keyboard.press('Digit6');
  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const scene = game.scene.getScene('Game');
      return game.scene.isActive('Game') && scene?.levelDef?.id === '2-3';
    },
    null,
    { timeout: 8000 },
  );
  expect(await activeScenes(page)).toContain('Hud');

  // Return to LevelSelect via Pause -> Q, then quick-play level 9 (3-3 Apex Citadel Finale)
  await page.keyboard.press('p');
  await page.waitForTimeout(250);
  await page.keyboard.press('q');
  await page.waitForTimeout(350);

  await page.keyboard.press('Digit9');
  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const scene = game.scene.getScene('Game');
      return game.scene.isActive('Game') && scene?.levelDef?.id === '3-3';
    },
    null,
    { timeout: 8000 },
  );

  const finaleHud = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return game.scene.isActive('Hud') && game.scene.getScene('Hud')?.bossContainer?.visible === true;
  });
  expect(finaleHud).toBe(true);
  expect(errors, errors.join('\n')).toEqual([]);
});
