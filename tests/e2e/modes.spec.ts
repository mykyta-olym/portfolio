import { expect, test } from '@playwright/test';
import { horizontalOverflow, waitForStage } from './helpers';

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the loader leaves quickly and text is shown without motion', async ({ page }) => {
    await page.goto('./');
    await waitForStage(page);
    const title = page.getByRole('heading', { level: 1 });
    await expect(title).toBeVisible();
    // No split lines are left behind: the original text is in place.
    await expect(title.locator('.line-slide')).toHaveCount(0);
    const video = page.locator('[data-hero-video]');
    await expect.poll(() => video.evaluate((element) => (element as HTMLVideoElement).paused)).toBe(true);
  });

  test('pinned and orbiting sections fall back to static layouts', async ({ page }) => {
    await page.goto('./');
    await waitForStage(page);
    await expect(page.locator('[data-module="showcase"]')).toHaveClass(/is-static/);
    await expect(page.locator('[data-module="orbit-gallery"]')).toHaveClass(/is-static/);
    await expect(page.locator('.disciplines__sticky')).toHaveCSS('position', 'static');
    await expect(page.locator('[data-discipline-image]').filter({ visible: true })).toHaveCount(4);
  });

  test('the menu keeps its video still with reduced motion', async ({ page }) => {
    await page.goto('./');
    await waitForStage(page);
    await page.locator('[data-menu-toggle]').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await page.locator('[data-menu-video]').evaluate((element) => (element as HTMLVideoElement).paused)).toBe(true);
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('content is readable and the loader never shows', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('[data-preloader]')).toBeHidden();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'relayq' })).toBeVisible();
    await expect(page.locator('.nav__fallback a')).toHaveCount(3);
  });

  test('case studies show every section', async ({ page }) => {
    await page.goto('work/stockroom/');
    await expect(page.locator('.case__tabpanel')).toHaveCount(3);
    for (const panel of await page.locator('.case__tabpanel').all()) await expect(panel).toBeVisible();
  });
});

for (const [width, height] of [
  [375, 812],
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
  [844, 390],
] as const) {
  test(`no horizontal overflow at ${width} by ${height}`, async ({ page, isMobile }) => {
    test.skip(isMobile, 'viewport sizes are set explicitly');
    await page.setViewportSize({ width, height });
    for (const path of ['./', 'work/', 'work/relayq/', 'about/', 'contact/']) {
      await page.goto(path);
      await waitForStage(page);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight / 2));
      await page.waitForTimeout(200);
      expect(await horizontalOverflow(page), `${path} at ${width}`).toBeLessThanOrEqual(0);
    }
  });
}

test('short screens show all disciplines and the showcase in normal scroll flow', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('./');
  await waitForStage(page);
  for (const selector of ['.disciplines__sticky', '.showcase__wrapper']) {
    await expect(page.locator(selector)).toHaveCSS('position', 'static');
  }
  const examples = page.locator('[data-discipline-image]');
  await expect(examples).toHaveCount(4);
  for (const example of await examples.all()) {
    await expect(example).toHaveCSS('opacity', '1');
    await expect(example.locator('figcaption')).toBeVisible();
  }
});

test('the full-bleed showcase shrinks and the caption follows its top edge', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the pinned transition is a desktop interaction');
  await page.setViewportSize({ width: 1046, height: 888 });
  await page.goto('./');
  await waitForStage(page);
  const showcase = page.locator('#showcase');
  const measure = (progress: number) =>
    showcase.evaluate(async (element, fraction) => {
      window.scrollTo(0, window.scrollY + element.getBoundingClientRect().top + (element.clientHeight - window.innerHeight) * fraction);
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      const frame = element.querySelector('[data-showcase-frame]');
      const caption = element.querySelector('[data-showcase-caption]');
      const copy = element.querySelector('[data-showcase-content]');
      if (!frame || !caption || !copy) throw new Error('Missing showcase elements');
      const top = frame.getBoundingClientRect().top;
      return {
        scale: new DOMMatrix(getComputedStyle(frame).transform).a,
        inset: caption.getBoundingClientRect().top - top,
        opacity: Number(getComputedStyle(copy).opacity),
        copyTop: copy.getBoundingClientRect().top,
        top,
      };
    }, progress);
  const start = await measure(0);
  expect(start.scale).toBeCloseTo(1, 2);
  expect(start.opacity).toBe(0);
  const middle = await measure(0.5);
  expect(middle.scale).toBeCloseTo(0.87, 2);
  expect(middle.opacity).toBeGreaterThan(0.2);
  expect(middle.opacity).toBeLessThan(0.8);
  expect(middle.inset).toBeCloseTo(start.inset, 0);
  const end = await measure(1);
  expect(end.scale).toBeCloseTo(0.74, 2);
  expect(end.opacity).toBeGreaterThan(0.99);
  expect(end.inset).toBeCloseTo(start.inset, 0);
  expect(end.copyTop - end.top).toBeGreaterThan(24);
  expect((await measure(0.5)).scale).toBeCloseTo(middle.scale, 2);
  expect((await measure(0)).opacity).toBe(0);
});
