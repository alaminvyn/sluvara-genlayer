import { expect, test } from '@playwright/test';

test('wallet-free archive shows both credits and the post-downgrade ledger', async ({ page, request }) => {
  const index = await request.get('/verification/index.json');
  expect(index.ok()).toBe(true);
  const archive = await index.json();
  test.skip(archive.runStatus !== 'complete' && !process.env.SLUVARA_REQUIRE_SETTLEMENT, 'Run after the verified settlement archive is installed');
  expect(archive.checkedAt).toBeTruthy();
  expect(archive.steps).toHaveLength(10);

  await page.route('https://studio.genlayer.com/api', route => route.abort());
  await page.goto('/facility');
  const ledger = page.locator('.balance-sheet');
  await expect(ledger.getByText('Archived execution', { exact: true })).toBeVisible();
  for (const [key, value] of [
    ['Initial principal', '100 u'], ['Contract balance', '70 u'], ['Sluvara policy ceiling', '25 u'],
    ['Cumulative committed', '30 u'], ['Confirmed delivery', '30 u'], ['Available capacity', '0 u'],
    ['Pending or unresolved', '0 u'], ['Excess commitment', '5 u'],
  ]) {
    await expect(ledger.locator('div').filter({ has: page.getByText(key, { exact: true }) }).getByText(value, { exact: true })).toBeVisible();
  }
  await expect(page.getByRole('button', { name: 'Open wallet to sign' })).toHaveCount(0);

  for (const [id, expected] of [['limited-delivery', '0.000001 GEN'], ['restored-delivery', '0.000002 GEN']]) {
    await page.goto(`/activity#${id}`);
    const event = page.locator(`#${id}`);
    await expect(event).toHaveAttribute('open', '');
    await expect(event.getByText(expected, { exact: true })).toBeVisible();
    const proof = archive.steps.find((step: { id: string }) => step.id === id).delivery;
    await expect(event.getByRole('link', { name: 'Credited SEND' })).toHaveAttribute('href', new RegExp(`${proof.id}$`));
    expect((await request.get(`/verification/receipts/${id}.json`)).ok()).toBe(true);
  }

  await page.goto('/activity#over-cap');
  await expect(page.locator('#over-cap').getByText(/reserve stayed at 90 u/)).toBeVisible();
  await page.goto('/verify');
  await expect(page.getByRole('link', { name: 'Balance and fee reconciliation' })).toHaveAttribute('href', '/verification/reconciliation.json');
});

test('an undetermined review shows no policy decision or delivery', async ({ page, request }) => {
  const index = await request.get('/verification/index.json');
  expect(index.ok()).toBe(true);
  const archive = await index.json();
  test.skip(archive.runStatus !== 'paused', 'Requires the paused-run archive');
  await page.route('https://studio.genlayer.com/api', route => route.abort());
  await page.goto('/activity#limited');
  await expect(page.locator('#limited').getByText('Finalized without consensus')).toBeVisible();
  await expect(page.getByText('Confirmed delivery')).toHaveCount(0);
  await page.goto('/recovery#may14');
  await expect(page.getByText('Sluvara policy target')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Review receipt' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Finalized decision' })).toHaveCount(0);
  await page.goto('/facility');
  const ledger = page.locator('.balance-sheet');
  await expect(ledger.getByText('Archived execution', { exact: true })).toBeVisible();
  await expect(ledger.locator('dd').allTextContents()).resolves.toEqual(['100 u', '100 u', '0 u', '0 u', '0 u', '0 u', '0 u', '0 u']);
  await expect(page.getByRole('button', { name: 'Open wallet to sign' })).toHaveCount(0);
});
