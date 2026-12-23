import { expect, test, type Page } from '@playwright/test';

// Pre-launch audit 2026-12-20, finding 17: a "Covered under" page always shows a destination or an explicit
// coverage statement in every category; breadcrumbs alone do not count.

const choose = async (page: Page, label: string): Promise<void> => {
  await page.getByRole('group', { name: 'Category' }).getByRole('button', { name: label, exact: true }).click();
};
const pointer = (page: Page) => page.getByRole('region', { name: 'Covered under' });

test('a pointer to a Stress echo page stays visible in Adults and names its category', async ({ page }) => {
  await page.goto('valvular-heart-disease/mitral-valve-disease/mitral-regurgitation/exercise-echo-in-mr/');
  await choose(page, 'Adults');
  const link = pointer(page).getByRole('link').first();
  await expect(link).toBeVisible();
  await expect(link).toContainText('Values for: Stress echo');
});

for (const [slug, block] of [
  ['eisenmenger-and-chd-associated-pah', 'adult-chd-assessment'],
  ['pulmonary-valve-rvot-lesions', 'rvot-grading-context'],
] as const) {
  test(`${slug}: new adult-only content is gated in Children, and adults can navigate to the related topics`, async ({
    page,
  }) => {
    await page.goto(`congenital-heart-disease-paediatric-and-adult/${slug}/#${block}`);
    const section = page.locator(`#${block}`);
    await choose(page, 'Children');
    await expect(section.locator('.note')).toBeHidden();
    await expect(section.locator('[data-age-notice]')).toBeVisible();
    await section.getByRole('button', { name: 'Switch to Adults' }).click();
    await expect(section.locator('.note')).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'See also' }).getByRole('link').first()).toBeVisible();
  });
}

// Audit 18: a deep link opened in another category offers one visible action instead of an empty area.
test('a Stress echo page opened in Adults offers "Show Stress echo values" and keeps the target anchor', async ({
  page,
}) => {
  await page.goto('stress-echocardiography/exercise-echo-in-valvular-disease/#valvular-cut-offs');
  await choose(page, 'Adults');
  await expect(page.locator('.society-filter')).toBeHidden();
  const action = page
    .locator('[data-category-notice="adult"]')
    .getByRole('button', { name: 'Show Stress echo values' });
  await expect(action).toBeVisible();
  await action.click();
  await expect(page.locator('#valvular-cut-offs .threshold-table')).toBeVisible();
  await expect(
    page.getByRole('group', { name: 'Category' }).getByRole('button', { name: 'Stress echo' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/#valvular-cut-offs$/);
  await choose(page, 'Adults');
});
