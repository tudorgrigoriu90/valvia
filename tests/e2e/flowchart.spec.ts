import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// PO-11: algorithms redrawn in Valvia's own format. Since CH-113 the interactive tree comes first and the whole
// flowchart (all branches) is one tap away, collapsed.

const LEAF = 'valvular-heart-disease/aortic-valve-disease/aortic-stenosis/asymptomatic-severe-as/';
const TITLE = 'Management of severe aortic stenosis (ESC/EACTS 2025, Figure 7)';

test('keeps the whole flowchart with numbered decisions, branches and outcomes behind "Whole algorithm"', async ({
  page,
}) => {
  await page.goto(LEAF);
  const chart = page.getByRole('figure', { name: TITLE });
  const whole = chart.locator('details.fc-whole');
  await expect(whole.locator('.fc-decision').first()).toBeHidden();
  await whole.getByText('Whole algorithm, all branches').click();
  await expect(whole.locator('.fc-decision').first()).toContainText(
    'Which independent cardiac operations are already planned?',
  );
  await expect(whole.locator('.fc-label').first()).toHaveText(
    'No surgery planned (including catheter-only); severe AS confirmed',
  );
  await expect(whole.locator('.fc-outcome', { hasText: 'TAVI' }).first()).toContainText('Class I');
  await expect(whole.locator('#algorithm--exercise-bp')).toContainText('Sustained BP fall >20 mmHg');
  await expect(whole.locator('#algorithm--risk-markers')).toContainText('Which qualifying high-risk criterion');
  await expect(whole.locator('.fc-label', { hasText: 'Repeated unexplained BNP' })).toBeVisible();
  await expect(chart.getByRole('link', { name: 'Open the original (opens in a new tab)' })).toHaveAttribute(
    'href',
    'https://doi.org/10.1093/eurheartj/ehaf194',
  );
  await expect(chart).toContainText('Redrawn by Valvia from');
});

test('in the whole flowchart, a path that rejoins an earlier step links to it instead of repeating it', async ({
  page,
}) => {
  await page.goto(LEAF);
  await page.getByRole('figure', { name: TITLE }).getByText('Whole algorithm, all branches').click();
  const link = page
    .getByRole('link', {
      name: /^Continue at \d+: Has Heart Team assessment established expected benefit and life expectancy beyond one year\?$/,
    })
    .first();
  expect(await link.getAttribute('href')).toBe('#algorithm--benefit');
  await link.click();
  await expect(page.locator('#algorithm--benefit')).toBeInViewport();
});

test('the whole flowchart fits a 360 px screen without horizontal scrolling and passes axe', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(LEAF);
  await page.getByRole('figure', { name: TITLE }).getByText('Whole algorithm, all branches').click();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const results = await new AxeBuilder({ page })
    .include('.flowchart')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations).toEqual([]);
});
