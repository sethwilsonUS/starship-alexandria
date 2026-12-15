import { test as base, expect } from '@playwright/test';

export const test = base.extend<{ browserErrors: string[] }>({
  browserErrors: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`console.error: ${message.text()}`);
    });

    await use(errors);
    expect(errors, `Unexpected browser errors:\n${errors.join('\n')}`).toEqual([]);
  }, { auto: true }],
});

// On CI, Chromium's software WebGL renderer can spend seconds repainting
// each step of a keyboard route. Use the game's Canvas fallback for these
// journeys. Visual, motion and resize checks keep the default renderer.
export const navigationTest = test.extend({
  launchOptions: async ({ browserName, launchOptions }, use) => {
    if (process.env.CI && browserName === 'chromium') {
      await use({ ...launchOptions, args: [...(launchOptions.args ?? []), '--disable-webgl'] });
    } else {
      await use(launchOptions);
    }
  },
});

export { expect };
