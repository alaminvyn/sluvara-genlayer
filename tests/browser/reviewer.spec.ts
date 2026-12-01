import { expect, test } from '@playwright/test';

for (const width of [1440, 390]) {
  test(`wallet-free recovery and facility at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width > 400 ? 1000 : 844 });
    const failures: string[] = [];
    page.on('pageerror', error => failures.push(error.message));
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Capital returns with consensus/ })).toBeVisible();
    await page.getByRole('button', { name: 'Downgrade' }).click();
    await expect(page.getByRole('button', { name: 'Downgrade' })).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.getByRole('link', { name: 'Explore the recovery' }).click();
    await page.getByRole('link', { name: /Operational recovery/ }).click();
    await expect(page.getByText('Download verified packet')).toBeVisible();
    await expect(page.getByText(/SHA-256 9493967/)).toBeVisible();
    await page.getByText('Kelp’s May 25 bridge update').click();
    await expect(page.getByText(/This closes the operational part/)).toBeVisible();
    await page.getByRole('link', { name: 'How to verify' }).click();
    await expect(page.getByRole('heading', { name: 'Verify the release.' })).toBeVisible();
    await page.getByRole('link', { name: 'Facility', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'The release ceiling.' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Open wallet to sign' })).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    expect(failures).toEqual([]);
  });
}
