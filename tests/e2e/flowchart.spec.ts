import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// PO-11: algorithms redrawn in Valvia's own format, readable on a phone without opening the source.

const LEAF = 'valvular-heart-disease/aortic-valve-disease/aortic-stenosis/asymptomatic-severe-as/';

test('shows the severe AS algorithm as a flowchart with numbered decisions, branches and outcomes', async ({
  page,
}) => {
  await page.goto(LEAF);
  const chart = page.getByRole('figure', { name: 'Management of severe aortic stenosis (ESC/EACTS 2025, Figure 7)' });
  await expect(chart.locator('.fc-decision').first()).toContainText('Symptoms?');
  await expect(chart.locator('.fc-label').first()).toHaveText('Yes');
  await expect(chart.locator('.fc-outcome', { hasText: 'TAVI' }).first()).toContainText('Class I');
  await expect(
    chart.locator('.fc-decision', { hasText: 'One or more of the following?' }).getByRole('listitem'),
  ).toHaveCount(5);
  await expect(chart.getByRole('link', { name: 'Open the original (opens in a new tab)' })).toHaveAttribute(
    'href',
    'https://doi.org/10.1093/eurheartj/ehaf194',
  );
  await expect(chart).toContainText('Redrawn by Valvia from');
});

test('a path that rejoins an earlier step links to it instead of repeating it', async ({ page }) => {
  await page.goto(LEAF);
  const link = page.getByRole('link', { name: /^Continue at \d+: Heart Team evaluation$/ }).first();
  const target = await link.getAttribute('href');
  expect(target).toBe('#algorithm--heart-team');
  await link.click();
  await expect(page.locator('#algorithm--heart-team')).toBeInViewport();
});

test('the flowchart fits a 360 px screen without horizontal scrolling and passes axe', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(LEAF);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const results = await new AxeBuilder({ page })
    .include('.flowchart')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations).toEqual([]);
});
