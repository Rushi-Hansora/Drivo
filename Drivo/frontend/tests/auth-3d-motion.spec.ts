import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Auth 3D & GSAP Motion (A-13 to A-17)', () => {
  test('form is visible immediately, role switch clears passwords & moves focus, zero infinite loops', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/login');

    const heading = page.getByRole('heading', { name: 'Welcome back' });
    await expect(heading).toBeVisible();
    expect(await heading.evaluate((el) => Number(getComputedStyle(el).opacity))).toBe(1);

    const passwordInput = page.getByLabel('Password', { exact: true });
    await passwordInput.fill('SecretPass#123');
    await expect(passwordInput).toHaveValue('SecretPass#123');

    await page.getByRole('radio', { name: 'Owner' }).click();
    await expect(page).toHaveURL(/as=owner/);
    await expect(page.getByRole('heading', { name: 'Partner & Desk Sign In' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Grow your rental business.' })).toBeVisible();

    // A-15: Password cleared on role switch
    await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');

    // A-15: Focus moves to active form heading after role switch settles
    await expect(page.getByRole('heading', { name: 'Partner & Desk Sign In' })).toBeFocused();

    // Hover panel & verify zero looping WAAPI animations on auth routes
    const stage = page.locator('[data-auth-3d-stage="true"]');
    await expect(stage).toBeVisible();
    const box = await stage.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.25);
      await page.waitForTimeout(250);
    }

    const infiniteCount = await page.evaluate(
      () =>
        document
          .getAnimations()
          .filter((anim) => anim.effect?.getComputedTiming().iterations === Infinity).length,
    );
    expect(infiniteCount).toBe(0);
    expect(pageErrors).toEqual([]);

    const axeResults = await new AxeBuilder({ page }).analyze();
    expect(
      axeResults.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
    ).toEqual([]);
  });

  test('owner 2-step registration updates aria-valuenow & heading focus, short viewports scroll cleanly', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 620 });
    await page.goto('/signup?as=owner');

    const progress = page.getByRole('progressbar', { name: 'Owner registration progress' });
    await expect(progress).toHaveAttribute('aria-valuenow', '1');
    await expect(page.getByText('Step 1 of 2', { exact: true })).toBeVisible();

    const ownerStep1Form = page.locator('form', { has: page.getByLabel('Owner full name') });
    await ownerStep1Form.getByLabel('Owner full name').fill('Aarav Mehta');
    await ownerStep1Form.getByLabel('Business email').fill('aarav@example.com');
    await ownerStep1Form.getByLabel('Business phone').fill('+919876543210');

    await ownerStep1Form.getByLabel('Password', { exact: true }).fill('StrongPass#2026');
    await ownerStep1Form.getByLabel('Confirm password', { exact: true }).fill('StrongPass#2026');

    await page.getByRole('button', { name: /Continue to Business Details/i }).click();

    await expect(progress).toHaveAttribute('aria-valuenow', '2');
    await expect(page.getByText('Step 2 of 2', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Step 2 — Business information/i })).toBeFocused();

    // Ensure submit button is reachable via document scroll (no inner clipping trap)
    const submitBtn = page.getByRole('button', { name: /Submit Partner Application/i });
    await submitBtn.scrollIntoViewIfNeeded();
    await expect(submitBtn).toBeVisible();

    // Back preserves Step 1 values
    await page.getByRole('button', { name: /^Back$/i }).click();
    await expect(progress).toHaveAttribute('aria-valuenow', '1');
    await expect(page.getByLabel('Owner full name')).toHaveValue('Aarav Mehta');
  });

  test('reduced motion & 390px phone disable 3D tilt/flip cleanly with zero axe violations', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/login');

    const stage = page.locator('[data-auth-3d-stage="true"]');
    await expect(stage).toBeVisible();
    expect(await stage.evaluate((el) => el.style.transform)).toBe('');

    await page.getByRole('radio', { name: 'Owner' }).click();
    await expect(page.getByRole('heading', { name: 'Partner & Desk Sign In' })).toBeVisible();
    expect(await stage.evaluate((el) => el.style.transform)).toBe('');

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);

    const axeResults = await new AxeBuilder({ page }).analyze();
    expect(
      axeResults.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
    ).toEqual([]);
  });
});
