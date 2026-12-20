import type { Page } from '@playwright/test';

/**
 * On a phone upright the bar's other buttons are in More's drawer (ROADMAP R447, ADR-1373): opens it, where there
 * is a More and its drawer is shut, so that Statistics, History, Relations, the Editor, Settings, Diplomacy, the
 * director and the date can be found. Elsewhere it does nothing.
 */
export async function openMore(page: Page): Promise<void> {
  const more = page.getByTestId('more-btn');
  if ((await more.count()) === 0) return;
  if ((await page.getByTestId('bar-drawer').count()) > 0) return;
  await more.click();
  await page.getByTestId('bar-drawer').waitFor();
}
