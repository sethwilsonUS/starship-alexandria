import { expect, test } from './fixtures';
import type { E2ESnapshot, PathStep } from './support/game';
import { chooseTheme, launchToShip, openMissionPicker, planPath, readSnapshot } from './support/game';

type E2EWindow = Window & { __STARSHIP_E2E__?: E2ESnapshot };

/**
 * Every other project runs with reducedMotion: 'reduce', so scene transitions
 * take their instant code paths. These @motion tests are the only coverage the
 * animated paths get: the beam-down tween chain must still hand off to
 * ExploreScene, and grid input must still unlock after the location card.
 */
test.describe('animated transitions @motion', () => {
  test('W and D share a single northeast step', async ({ page }) => {
    await launchToShip(page, { seed: 'motion-animated-beam' });
    const { player } = await chooseTheme(page, await openMissionPicker(page), 'scriptorium');
    await page.waitForFunction(() => (window as E2EWindow).__STARSHIP_E2E__?.inputReady);
    const controls = page.locator('#game-controls');
    await controls.focus();
    // Send a brief chord in one browser task so even a slow renderer sees
    // both keys held together, with no opportunity for a north-only step.
    await controls.evaluate((target) => {
      for (const type of ['keydown', 'keyup']) {
        for (const code of ['KeyW', 'KeyD']) {
          target.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true }));
        }
      }
    });
    await page.waitForFunction(() => (window as E2EWindow).__STARSHIP_E2E__?.animatedStepsCompleted);
    const after = await readSnapshot(page);
    expect(after.player).toEqual({ x: player.x + 1, y: player.y - 1 });
    expect(after.animatedStepsCompleted).toBe(1);
    expect(after.playerMidStep).toBe(false);
  });

  test('animated beam-down reaches the surface and unlocks input', async ({ page }) => {
    await launchToShip(page, { seed: 'motion-animated-beam' });
    const picker = await openMissionPicker(page);

    // chooseTheme waits for the surface snapshot; under full motion this only
    // resolves if the animated beam sequence completes its handoff.
    const snapshot = await chooseTheme(page, picker, 'scriptorium');
    expect(snapshot.themeId).toBe('scriptorium');

    // Prove this project actually routed down the animated branch: the scene
    // resolved the motion preference to full motion, so the beam-down and the
    // step animations below ran their tween chains rather than the instant path.
    const motionEnabled = await page.evaluate(
      () => (window as E2EWindow).__STARSHIP_E2E__?.motionEnabled,
    );
    expect(motionEnabled).toBe(true);

    await page.waitForFunction(
      () => (window as E2EWindow).__STARSHIP_E2E__?.inputReady === true,
    );

    // One real movement step, route derived with BFS. The player spawns on the
    // transporter pad, so route toward the vault (never the spawn tile), with
    // the other entities as fallback targets.
    const step = firstRouteStep(snapshot);
    await page.locator('#game-controls').focus();

    // A software-rendered frame can last longer than the whole step. Check
    // the real tween completion callback, even if no poll saw the midpoint.
    expect(snapshot.animatedStepsCompleted).toBe(0);
    await page.keyboard.press(step.key);
    await page.waitForFunction(({ x, y }) => {
      const world = (window as E2EWindow).__STARSHIP_E2E__;
      return world?.animatedStepsCompleted === 1 && world.player.x === x && world.player.y === y;
    }, step.to, { timeout: 15_000 });

    const after = await readSnapshot(page);
    expect(after.playerMidStep).toBe(false);
    expect(after.player).toEqual(step.to);
  });
});

/** First step of the first non-empty BFS route to the vault or any other entity. */
function firstRouteStep(snapshot: E2ESnapshot): PathStep {
  const candidates: Array<{ target: { x: number; y: number }; range: 'on' | 'adjacent' }> = [
    { target: snapshot.vault!.position, range: 'adjacent' },
    ...snapshot.entities.map((entity) => ({
      target: entity.position,
      range: entity.blocksMovement ? ('adjacent' as const) : ('on' as const),
    })),
  ];
  for (const { target, range } of candidates) {
    try {
      const path = planPath(snapshot, target, range);
      if (path.length) return path[0];
    } catch {
      // Unreachable from spawn — try the next candidate.
    }
  }
  throw new Error('No BFS route with at least one step from the spawn tile');
}
