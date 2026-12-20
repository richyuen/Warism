import { expect, test } from '@playwright/test';

// ROADMAP R449 (the user, 20 December 2026: "How do you do a sea battle from main menu?"): the title's Battle form
// offers the open sea as its ground, and the sides picked there sail in it.

test('the title\'s Battle form: the open sea puts the land\'s choices away and opens the sea battle of the two sides', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  await page.getByTestId('title-battle-west').selectOption('JAP');
  await page.getByTestId('title-battle-east').selectOption('USA');
  await expect(page.getByTestId('title-battle-kind')).toBeVisible();
  await page.getByTestId('title-battle-field').selectOption('sea');
  for (const key of ['kind', 'weather', 'forces', 'air']) await expect(page.getByTestId(`title-battle-${key}`)).toHaveCount(0);
  await expect(page.getByTestId('title-battle-sea')).toBeVisible();
  // Back to land, they are there again, as they were.
  await page.getByTestId('title-battle-field').selectOption('desert');
  await expect(page.getByTestId('title-battle-forces')).toHaveValue('combined');
  await page.getByTestId('title-battle-field').selectOption('sea');
  await page.getByTestId('title-battle-start').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/evidence/R449/title-form.png' });
  await page.getByTestId('title-battle-start').click();
  await page.waitForFunction(() => (window as unknown as { __sea?: { ready?: boolean } }).__sea?.ready === true, undefined, { timeout: 120_000 });
  expect(await page.evaluate(() => (window as unknown as { __sea: { state(): { tags: string[] } } }).__sea.state().tags)).toEqual(['JAP', 'USA']);
});
