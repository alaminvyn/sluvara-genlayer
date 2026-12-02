import { expect, test } from '@playwright/test';

for (const width of [1920, 1440, 768, 390, 320]) {
  test(`wallet-free navigation and layout at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width > 690 ? 1000 : 844 });
    const failures: string[] = [];
    page.on('pageerror', error => failures.push(error.message));
    await page.route('https://studio.genlayer.com/api', route => route.abort());
    const noOverflow = async () => {
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    };
    await page.goto('/');
    await expect(page).toHaveTitle('Sluvara');
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'Sluvara');
    await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute('content', 'Sluvara');
    await expect(page.getByRole('heading', { name: /Capital returns with consensus/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Sluvara policy ceilings' })).toBeVisible();
    if (width >= 1440) {
      const layout = await page.evaluate(async () => {
        await document.fonts.ready;
        const range = document.createRange();
        range.selectNodeContents(document.querySelector('.hero h1')!);
        const lines = new Set(Array.from(range.getClientRects()).filter(box => box.width > 0).map(box => Math.round(box.top))).size;
        const shells = Array.from(document.querySelectorAll('header.shell, main.shell, footer.shell'), element => {
          const { left, width } = element.getBoundingClientRect();
          return { left, width };
        });
        return { lines, shells };
      });
      expect(layout.lines).toBeGreaterThanOrEqual(2);
      expect(layout.lines).toBeLessThanOrEqual(3);
      expect(layout.shells).toHaveLength(3);
      for (const shell of layout.shells) {
        expect(Math.abs(shell.width - Math.min(width * .9, 1560))).toBeLessThan(1);
        expect(shell.left).toBe(layout.shells[0].left);
      }
    }
    await page.getByRole('button', { name: 'Restored' }).click();
    await expect(page.getByText('Historical checkpoint', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Latest recorded state · Restricted' })).toBeVisible();
    await page.getByRole('button', { name: 'Downgrade' }).click();
    await expect(page.getByRole('button', { name: 'Downgrade' })).toHaveAttribute('aria-pressed', 'true');
    await noOverflow();
    await page.getByRole('link', { name: 'Explore the recovery' }).click();
    await expect(page.getByRole('heading', { name: 'Recovery timeline' })).toBeVisible();
    await page.getByRole('link', { name: /Operational recovery/ }).click();
    await expect(page.getByText('Download verified packet')).toBeVisible();
    await expect(page.getByText('Historical outcome · RESTORED')).toBeVisible();
    await expect(page.getByText(/SHA-256 9493967/)).toBeVisible();
    await page.getByText('Kelp’s May 25 bridge update').click();
    await expect(page.getByText(/This closes the operational part/)).toBeVisible();
    await noOverflow();
    await page.getByRole('link', { name: 'View facility state' }).click();
    await expect(page.getByRole('heading', { name: 'Capital facility' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Request allocation' })).toBeVisible();
    await expect(page.getByText(/Guardian restriction active/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Open wallet to sign' })).toHaveCount(0);
    await noOverflow();
    await page.getByRole('link', { name: 'Activity', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Transaction activity' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Execution history' })).toBeVisible();
    const panel = await page.locator('.activity-log').boundingBox();
    const main = await page.locator('main').boundingBox();
    expect(panel?.width).toBe(main?.width);
    const delivery = page.locator('#restored-delivery');
    await delivery.locator('summary').click();
    await expect(delivery.getByRole('link', { name: 'Credited SEND' })).toBeVisible();
    await noOverflow();
    await page.getByRole('link', { name: 'How to verify' }).click();
    await expect(page.getByRole('heading', { name: 'Verify the release.' })).toBeVisible();
    await noOverflow();
    expect(failures).toEqual([]);
  });
}
