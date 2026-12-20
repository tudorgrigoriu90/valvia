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

for (const slug of ['eisenmenger-and-chd-associated-pah', 'pulmonary-valve-rvot-lesions']) {
  test(`${slug}: in Children, the destination stays visible and the missing coverage is stated`, async ({ page }) => {
    await page.goto(`congenital-heart-disease-paediatric-and-adult/${slug}/`);
    await choose(page, 'Children');
    await expect(pointer(page).getByRole('link').first()).toBeVisible();
    await expect(pointer(page).locator('[data-category-notice="paediatric"]')).toContainText(
      'No Children values for this topic',
    );
    await choose(page, 'Adults');
  });
}
