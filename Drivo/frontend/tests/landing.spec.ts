import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'mobile-390', width: 390, height: 844 },
] as const;

for (const vp of VIEWPORTS) {
  test.describe(`Landing page (${vp.name})`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test('sticky header updates data-scrolled and remains at top = 0', async ({ page }) => {
      await page.goto('/?intro=always');
      const header = page.locator('header');
      await expect(header).toBeVisible();
      await expect(header).not.toHaveAttribute('data-scrolled', 'true');

      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await expect(header).toHaveAttribute('data-scrolled', 'true');
      const box = await header.boundingBox();
      expect(box?.y).toBe(0);
    });

    test('no horizontal scroll overflow', async ({ page }) => {
      await page.goto('/?intro=always');
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(hasOverflow).toBe(false);
    });

    test('accessibility audit via @axe-core/playwright has no serious or critical violations', async ({
      page,
    }) => {
      await page.goto('/');
      // Wait for entrance reveal states and fonts
      await page.waitForTimeout(400);
      const results = await new AxeBuilder({ page }).analyze();
      const seriousOrCritical = results.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical',
      );
      expect(seriousOrCritical).toEqual([]);
    });
  });
}

test.describe('Landing page behaviors (1440px)', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('intro hides slogan initially at 0.3s, shows all hero elements by 3.5s, and skips on keypress', async ({
    page,
  }) => {
    await page.goto('/?intro=always');
    const sloganLine1 = page.locator('.drivo-slogan-line-1');

    // At 300ms (before 1200ms slogan delay), opacity is still 0
    await page.waitForTimeout(300);
    const earlyOpacity = await sloganLine1.evaluate((el) => Number(getComputedStyle(el).opacity));
    expect(earlyOpacity).toBeLessThan(0.2);

    // Pressing a key skips remaining intro animations immediately
    await page.keyboard.press('Space');
    await expect(page.locator('html')).toHaveAttribute('data-intro', 'done');
    const afterSkipOpacity = await sloganLine1.evaluate((el) =>
      Number(getComputedStyle(el).opacity),
    );
    expect(afterSkipOpacity).toBe(1);
    await expect(page.getByRole('button', { name: 'Search cars' })).toBeVisible();

    // Full un-skipped intro completes by 3.5s
    await page.goto('/?intro=always');
    await page.waitForTimeout(3500);
    expect(await sloganLine1.evaluate((el) => Number(getComputedStyle(el).opacity))).toBe(1);
    expect(
      await page.locator('.drivo-hero-search').evaluate((el) => Number(getComputedStyle(el).opacity)),
    ).toBe(1);
    expect(
      await page
        .locator('.drivo-hero-trust')
        .first()
        .evaluate((el) => Number(getComputedStyle(el).opacity)),
    ).toBe(1);
  });

  test('reducedMotion shows final state and odometer values immediately', async ({ page }) => {
    await page.route('**/api/v1/public/stats', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            vehicles: 42,
            owners: 12,
            cities: 5,
            completedTrips: 318,
            generatedAt: '2026-12-15T06:00:00.000Z',
          },
        }),
      }),
    );

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-intro', 'done');
    const band = page.getByTestId('live-stats-band');
    await band.scrollIntoViewIfNeeded();
    await expect(band.locator('[aria-label="42 Cars on Drivo"]')).toBeVisible();
    await expect(band.locator('[aria-label="318 Trips completed"]')).toBeVisible();
  });

  test('odometer animates between 0 and target at 500ms and reaches exact target by 3s', async ({
    page,
  }) => {
    await page.route('**/api/v1/public/stats', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            vehicles: 128,
            owners: 46,
            cities: 9,
            completedTrips: 1284,
            generatedAt: '2026-12-15T06:00:00.000Z',
          },
        }),
      }),
    );

    await page.goto('/');
    await page.keyboard.press('Escape');
    const band = page.getByTestId('live-stats-band');
    await band.scrollIntoViewIfNeeded();
    await expect(band.locator('[aria-label="128 Cars on Drivo"]')).toBeVisible();

    const firstUnitStrip = band
      .locator('.drivo-tabular')
      .first()
      .locator('> span')
      .last()
      .locator('> span')
      .first();
    await page.waitForTimeout(500);
    const midTransform = await firstUnitStrip.evaluate((el) => el.style.transform);
    expect(midTransform).not.toBe('translateY(-8em)');

    await page.waitForTimeout(2600);
    const finalTransform = await firstUnitStrip.evaluate((el) => el.style.transform);
    expect(finalTransform).toBe('translateY(-8em)');
  });

  test('hides numbers band cleanly with zero uncaught errors when stats API fails', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const appConsoleErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !msg.text().includes('Failed to load resource')) {
        appConsoleErrors.push(msg.text());
      }
    });

    await page.route('**/api/v1/public/stats', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ success: false }),
      }),
    );

    await page.goto('/');
    await expect(page.getByTestId('live-stats-band')).toHaveCount(0);
    expect(pageErrors).toEqual([]);
    expect(appConsoleErrors).toEqual([]);
  });

  test('below-the-fold sections remain unrevealed initially and gain .is-in on scroll', async ({
    page,
  }) => {
    await page.goto('/');
    const whySection = page.locator('#why-drivo');
    await expect(whySection).toHaveCount(1);
    await expect(whySection).not.toHaveClass(/is-in/);

    await whySection.scrollIntoViewIfNeeded();
    await expect(whySection).toHaveClass(/is-in/);
  });

  test('submitting search form with city Ahmedabad navigates to /cars?city=Ahmedabad&from=...&to=...', async ({
    page,
  }) => {
    await page.goto('/');
    await page.keyboard.press('Escape');
    await page.getByLabel('City').fill('Ahmedabad');
    await page.getByRole('button', { name: 'Search cars' }).click();

    await expect(page).toHaveURL(/\/cars\?city=Ahmedabad&from=.+&to=.+/);
    await expect(page.getByRole('heading', { name: 'Cars in Ahmedabad' })).toBeVisible();
  });

  test('tagline word-by-word highlight reveals on scroll', async ({ page }) => {
    await page.goto('/');
    const taglineSection = page.locator('#tagline-statement');
    await expect(taglineSection).toHaveCount(1);
    await expect(taglineSection).not.toHaveClass(/is-in/);

    const lastWord = taglineSection.locator('.drivo-tagline-word').last();
    expect(await lastWord.evaluate((el) => Number(getComputedStyle(el).opacity))).toBeLessThan(0.65);

    await taglineSection.scrollIntoViewIfNeeded();
    await expect(taglineSection).toHaveClass(/is-in/);
    await page.waitForTimeout(1400);
    expect(await lastWord.evaluate((el) => Number(getComputedStyle(el).opacity))).toBe(1);
  });

  test('/cars studio preview renders sample fleet without overflow or a11y errors', async ({ page }) => {
    await page.goto('/cars?city=Ahmedabad');
    await expect(page.getByRole('heading', { name: 'Cars in Ahmedabad' })).toBeVisible();
    await expect(page.locator('article').first()).toBeVisible();
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
    const results = await new AxeBuilder({ page }).analyze();
    const seriousOrCritical = results.violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical',
    );
    expect(seriousOrCritical).toEqual([]);
  });

  test('/login and /signup auth routes render without LazyMotion runtime errors or infinite loops', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/login');
    await expect(page.getByRole('button', { name: /sign in/i }).first()).toBeVisible();
    await page.getByRole('radio', { name: 'Owner' }).click();
    await expect(page.getByRole('heading', { name: 'Grow your rental business.' })).toBeVisible();

    const infiniteCount = await page.evaluate(() => {
      return document
        .getAnimations()
        .filter((anim) => anim.effect?.getComputedTiming().iterations === Infinity).length;
    });
    expect(infiniteCount).toBe(0);

    await page.goto('/signup');
    await expect(page.getByRole('heading', { name: /create your drivo account/i })).toBeVisible();
    await page.getByRole('radio', { name: 'Owner' }).click();
    await expect(page.getByRole('heading', { name: /register your fleet business/i })).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('HowItWorks updates --p on scroll without changing while idle', async ({ page }) => {
    await page.goto('/?intro=always');
    const how = page.locator('#how-it-works');
    await expect(how).toHaveCount(1);
    await how.scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);

    const p1 = await page
      .locator('#how-it-works div[style*="--p"]')
      .first()
      .evaluate((el) => el.style.getPropertyValue('--p'));
    expect(Number(p1)).toBeGreaterThan(0);

    await page.waitForTimeout(350);
    const p2 = await page
      .locator('#how-it-works div[style*="--p"]')
      .first()
      .evaluate((el) => el.style.getPropertyValue('--p'));
    expect(p2).toBe(p1);
  });

  test('LiveStats performs at most one mount verification fetch and does not poll rapidly', async ({
    page,
  }) => {
    let clientStatRequests = 0;
    await page.route('**/api/v1/public/stats', (route) => {
      clientStatRequests += 1;
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            vehicles: 10,
            owners: 3,
            cities: 2,
            completedTrips: 25,
            generatedAt: new Date().toISOString(),
          },
        }),
      });
    });

    await page.goto('/');
    await page.waitForTimeout(1500);
    if ((await page.getByTestId('live-stats-band').count()) > 0) {
      expect(clientStatRequests).toBeLessThanOrEqual(1);
    }
  });

  test('/cars caps oversized query city parameter safely', async ({ page }) => {
    const hugeCity = 'Ahmedabad'.repeat(20);
    await page.goto(`/cars?city=${hugeCity}`);
    const headingText = (await page.locator('h1').textContent()) ?? '';
    expect(headingText.length).toBeLessThanOrEqual('Cars in '.length + 80);
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasOverflow).toBe(false);
  });

  test('drivo_motion=full cookie overrides reducedMotion media across page reload', async ({
    page,
    context,
    baseURL,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await context.addCookies([
      { name: 'drivo_motion', value: 'full', url: `${baseURL ?? 'http://127.0.0.1:3001'}/` },
    ]);
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'full');

    await page.reload();
    await page.waitForTimeout(250);
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'full');
    const sloganOpacity = await page
      .locator('.drivo-slogan-line-1')
      .evaluate((el) => Number(getComputedStyle(el).opacity));
    expect(sloganOpacity).toBeLessThan(0.2);
  });

  test('GSAP ScrollTrigger honors reducedMotion on HowItWorks and renders /cars studio cards cleanly', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const howContainer = page.locator('#how-it-works div[style*="--p"]').first();
    await expect(howContainer).toHaveAttribute('style', /--p:\s*1\b/);
    await expect(page.locator('html')).not.toHaveClass(/\blenis\b/);

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/cars?city=Ahmedabad');
    await expect(page.locator('html')).toHaveClass(/\blenis\b/);
    const cards = page.locator('[data-car-card]');
    await expect(cards.first()).toBeVisible();
    await page.waitForTimeout(450);
    const firstOpacity = await cards.first().evaluate((el) => Number(getComputedStyle(el).opacity));
    expect(firstOpacity).toBe(1);

    // Auth/app routes keep native scrolling (Lenis cleanly unmounts on navigation)
    await page.goto('/login');
    await expect(page.locator('html')).not.toHaveClass(/\blenis\b/);
  });

  test('Sign in link navigates cleanly and hero slogan stays proportionally sized on 1440px', async ({
    page,
  }) => {
    await page.goto('/?intro=always');
    const sloganPx = await page
      .locator('#hero-slogan')
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(sloganPx).toBeGreaterThanOrEqual(40);
    expect(sloganPx).toBeLessThanOrEqual(56);

    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('button', { name: /sign in/i }).first()).toBeVisible();
  });
});
