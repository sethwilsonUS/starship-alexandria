// Return with 19 books and a completed garden. Begin the expedition with 16 earlier finds.
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

function priorPages(total) {
  const prior = ['little-women-inkstand', 'arabian-nights-valley'];
  const books = parse(
    readFileSync(new URL('../../public/content/books.yaml', import.meta.url), 'utf8'),
  ).books;
  const other = books
    .flatMap((b) => b.fragments)
    .filter((f) => !f.themeAffinities.includes('gardens') && !prior.includes(f.id))
    .map((f) => f.id);
  const pages = other.slice(0, total - 3 - prior.length).concat(prior);
  if (pages.length !== total - 3) throw Error('No validated garden setup for ' + total);
  return pages;
}

export async function seedHope(page, total = 19) {
  await page.addInitScript((collectedFragmentIds) => {
    localStorage.setItem(
      'starship-alexandria-save',
      JSON.stringify({
        version: 7,
        state: {
          schemaVersion: 7,
          collectedFragmentIds,
          hasSeenHowToPlay: true,
          hasSeenSurfaceHints: true,
        },
      }),
    );
  }, priorPages(total));
}

export async function prepareHope(p) {
  const wait = (ms) => p.clock.runFor(ms);
  const controls = p.locator('#game-controls');
  async function press(key, delay = key === 'Escape' ? 1450 : 650) {
    await p.keyboard.press(key);
    await wait(delay);
  }
  async function walk(route, x, y) {
    await controls.focus();
    for (const [, direction, count] of route.matchAll(/([wasd])(\d*)/g)) {
      for (let i = 0; i < Number(count || 1); i++) await p.keyboard.press(direction);
    }
    await wait(100);
    const here = await p.evaluate(() => window.__STARSHIP_E2E__.player);
    if (here.x !== x || here.y !== y)
      throw Error('Garden detour missed ' + x + ',' + y + ' at ' + JSON.stringify(here));
  }
  async function finishReading() {
    await p.locator('#fragment-label').waitFor({ timeout: 3500 });
    if (await p.locator('#area-complete').count()) throw Error('Completed before Hope');
    await press('Escape');
  }
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await wait(120);
  await walk('d s3', 12, 13);
  await press('e'); // Greenhouse log
  await press('Escape');
  await walk('a s23 d3 s d8 s d14 w', 36, 37);
  await press('e'); // Jane Eyre
  await finishReading();
  await walk('d4', 40, 37);
  await press('e', 750); // Unlock
  await press('Escape');
  await press('e'); // Retrieve Argos
  await press('r');
  await finishReading();
  await walk('a5 s a13 w a8 w a3 w26', 11, 10);
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await wait(500);
  await controls.focus();
}
