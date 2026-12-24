import { expect, test } from '@playwright/test';

// Pre-launch audit 2026-12-20, finding 17: a "Covered under" page always shows a destination or an explicit
// coverage statement in every category; breadcrumbs alone do not count.

test('MR exercise reference gives interpretation in Adults and links the stress table by its category', async ({
  page,
}) => {
  await page.goto('valvular-heart-disease/mitral-valve-disease/mitral-regurgitation/exercise-echo-in-mr/');

  await expect(page.locator('#mr-exercise-context .note')).toBeVisible();
  await expect(page.locator('#mr-exercise-context')).toContainText('at 18 mm only the table criterion is met');
  const related = page.getByRole('navigation', { name: 'Related references' });
  await expect(
    related.getByRole('link', { name: /Exercise and dobutamine stress echo in valvular disease/ }),
  ).toBeVisible();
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

    await expect(section.locator('[data-scope-label]')).toHaveText('Adults');
    await expect(section.locator('.note')).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Related references' }).getByRole('link').first()).toBeVisible();
  });
}

// Audit 18: a deep link opened in another category offers one visible action instead of an empty area.
test('a Stress echo page opened in Adults offers "Show Stress echo values" and keeps the target anchor', async ({
  page,
}) => {
  await page.goto('stress-echocardiography/exercise-echo-in-valvular-disease/#valvular-cut-offs');

  await expect(page.locator('.society-filter')).toBeVisible();
  await expect(page.locator('#valvular-cut-offs .threshold-table')).toBeVisible();
  await expect(page.locator('#valvular-cut-offs [data-scope-label]')).toContainText('Stress echo');
  await expect(page).toHaveURL(/#valvular-cut-offs$/);
});
