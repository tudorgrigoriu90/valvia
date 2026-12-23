import { expect, test, type Locator, type Page } from '@playwright/test';

const MR = 'valvular-heart-disease/mitral-valve-disease/mitral-regurgitation/primary-mr-intervention-thresholds/';
const AR =
  'valvular-heart-disease/aortic-valve-disease/aortic-regurgitation/aortic-regurgitation-intervention-thresholds/';
const NO_ROOT = 'No — assessed, no independent indication';
const INELIGIBLE = 'No — Heart Team confirms ineligibility';
const NO_AF_SPAP = 'No: AF absent or unrelated to MR, resting SPAP ≤50 mmHg';
const AF_UNKNOWN = 'AF attribution unknown; reliable resting SPAP ≤50 mmHg';
const STABLE = 'Established chronic and stable';
const PRESSURE_LOW = 'Reliable resting SPAP ≤50 mmHg';
const flow = (page: Page) => page.locator('section#algorithm [data-decision-tree]');
const path = (page: Page) => flow(page).locator('[data-dt-path] > .dt-card');

async function steps(page: Page, ...answers: string[]) {
  for (const answer of answers) {
    await path(page).last().getByRole('button', { name: answer, exact: true }).click();
  }
}

async function end(page: Page, node: string, clinicalClass?: string) {
  const card = path(page).last();
  await expect(card).toHaveAttribute('data-dt-node', node);
  await expect(card).toHaveAttribute('data-dt-state', 'end');
  if (clinicalClass) {
    await expect(card.locator('.dt-badge:not(.dt-badge--draft)')).toHaveText(clinicalClass);
    await expect(card.locator('.dt-badge--draft')).toHaveText('Not yet clinically reviewed');
  } else {
    await expect(card.locator('.dt-badge:not(.dt-badge--draft)')).toHaveCount(0);
  }
  return card;
}

test('A05: MR isolates qualifying AF or pressure and does not infer a class from unrelated AF', async ({ page }) => {
  await page.goto(MR);
  await steps(page, STABLE, 'No independent cardiac surgery planned (including catheter-only treatment)');
  await steps(page, 'No', 'No', PRESSURE_LOW, 'No');
  await expect(path(page).last()).toContainText('AF secondary to MR or SPAP at rest >50 mmHg?');
  await expect(path(page).last()).toContainText('SPAP of exactly 50 mmHg does not qualify');
  // AF secondary to MR, or SPAP 51 mmHg even without AF.
  await steps(page, 'Yes — AF attributable to MR confirmed');
  await end(page, 'surgery-class-iia', 'Class IIa');
  const af = flow(page).locator('[data-dt-path] [data-dt-node="af-spap"]');
  await af.getByRole('button', { name: NO_AF_SPAP, exact: true }).click();
  // Unrelated AF with SPAP 38 mmHg, or no AF at exactly 50 mmHg; no other triggers.
  await steps(page, 'No');
  await end(page, 'watchful-waiting');
  await expect(flow(page).locator('[data-dt-path] [data-dt-node="surgery-class-iia"]')).toHaveCount(0);
  await af.getByRole('button', { name: AF_UNKNOWN, exact: true }).click();
  await steps(page, 'No');
  await end(page, 'marker-review');
  await expect(path(page).last()).toHaveClass(/dt-card--stop/);
  await expect(flow(page).locator('[data-dt-path] [data-dt-node="watchful-waiting"]')).toHaveCount(0);
});

test('A05: unknown AF attribution does not hide an independently qualifying LA route', async ({ page }) => {
  await page.goto(MR);
  await steps(page, STABLE, 'No independent cardiac surgery planned (including catheter-only treatment)');
  await steps(page, 'No', 'No', PRESSURE_LOW, 'No', AF_UNKNOWN, 'Yes', 'Yes');
  await end(page, 'surgical-repair', 'Class IIa');
});

test('A06: symptomatic severe AR with Heart Team ineligibility still requires suitable anatomy', async ({ page }) => {
  await page.goto(AR);
  await steps(
    page,
    STABLE,
    NO_ROOT,
    'Yes',
    'None of the three operations planned (including catheter-only)',
    'Yes',
    INELIGIBLE,
    'Yes',
  );
  const positive = await end(page, 'tavi', 'Class IIb');
  await expect(positive).toContainText('TAVI may be considered');
  await expect(positive).toContainText('experienced centre');
  await expect(positive).toContainText('suitable anatomy');

  const anatomy = flow(page).locator('[data-dt-path] [data-dt-node="tavi-anatomy"]');
  await anatomy.getByRole('button', { name: 'No', exact: true }).click();
  await end(page, 'tavi-not-suitable');
  await expect(flow(page).locator('[data-dt-path] [data-dt-node="tavi"]')).toHaveCount(0);

  await anatomy.getByRole('button', { name: 'Not assessed or uncertain', exact: true }).click();
  await end(page, 'tavi-anatomy-review');
  const eligibility = flow(page).locator('[data-dt-path] [data-dt-node="eligible"]');
  await eligibility.getByRole('button', { name: 'Not established', exact: true }).click();
  await end(page, 'surgical-eligibility-review');
  await expect(flow(page).locator('[data-dt-path] [data-dt-node="tavi-anatomy"]')).toHaveCount(0);
});

test('A07: independent root indication and confirmed valve preservation suitability are distinct', async ({ page }) => {
  await page.goto(AR);
  await steps(page, STABLE);
  await expect(path(page).last()).toContainText('independently established indication for aortic root surgery');
  await expect(path(page).last()).toContainText('not an isolated root-surgery indication');
  await steps(page, 'Not established or uncertain');
  await end(page, 'root-indication-review');

  await flow(page)
    .locator('[data-dt-path] [data-dt-node="root"]')
    .getByRole('button', { name: 'Yes', exact: true })
    .click();
  await steps(page, 'No', 'Yes');
  await end(page, 'vsarr', 'Class I');

  const preservation = flow(page).locator('[data-dt-path] [data-dt-node="root-preservation-candidate"]');
  await preservation.getByRole('button', { name: 'No', exact: true }).click();
  await end(page, 'root-technique-review');
  await expect(flow(page).locator('[data-dt-path] [data-dt-node="vsarr"]')).toHaveCount(0);
  await preservation.getByRole('button', { name: 'Not established', exact: true }).click();
  await end(page, 'root-technique-review');
});

test('A05: a failed three-marker repair eligibility answer cannot be bypassed through unrelated AF', async ({
  page,
}) => {
  await page.goto(MR);
  await steps(page, STABLE, 'No independent cardiac surgery planned (including catheter-only treatment)');
  await steps(page, 'No', 'No', PRESSURE_LOW, 'Yes', 'No', 'No: AF unrelated to MR, resting SPAP ≤50 mmHg');
  await end(page, 'marker-review');
});

test('A06: ESC source filtering and print display preserve the conditional TAVI result', async ({ page }) => {
  await page.goto(AR);
  const filter = page.getByRole('group', { name: 'Show values from' });
  await filter.getByRole('button', { name: /^ASE\b/ }).click();
  await expect(page.locator('section#algorithm')).toBeHidden();
  await filter.getByRole('button', { name: 'ESC/EACVI' }).click();
  await expect(page.locator('section#algorithm')).toBeVisible();
  await page.locator('section#algorithm').getByText('Whole algorithm, all branches').click();
  await page.emulateMedia({ media: 'print' });
  const result = page.locator('section#algorithm .fc-outcome', {
    has: page.getByText('TAVI may be considered', { exact: true }),
  });
  await expect(result).toBeVisible();
  await expect(result).toContainText('surgical ineligibility established by the Heart Team');
  await expect(result).toContainText('suitable anatomy');
  await expect(result).toContainText('Not yet clinically reviewed');
});

test.describe('A05–A07: same safety conditions in the no-JavaScript static figures', () => {
  test.use({ javaScriptEnabled: false });

  const whole = (page: Page): Locator => page.locator('section#algorithm .fc-whole');
  test('MR static figure qualifies the isolated Class IIa outcome', async ({ page }) => {
    await page.goto(MR);
    await expect(whole(page).locator('#algorithm--af-spap')).toContainText('AF secondary to MR');
    const card = whole(page)
      .locator('.fc-outcome', {
        has: page.getByText('MV surgery (preferably repair) should be considered', { exact: true }),
      })
      .first();
    await expect(card).toBeVisible();
    await expect(card).toContainText('AF attributable to MR');
    await expect(card).toContainText('Class IIa');
    await expect(card).toContainText('Not yet clinically reviewed');
  });

  test('AR static figure qualifies the TAVI and root preservation outcomes', async ({ page }) => {
    await page.goto(AR);
    await expect(whole(page).locator('#algorithm--root')).toContainText('independently established indication');
    await expect(whole(page).locator('#algorithm--root-preservation-candidate')).toContainText('likely durable');
    const vsarr = whole(page).locator('.fc-outcome', {
      has: page.getByText('Valve-sparing aortic root replacement (VSARR)', { exact: true }),
    });
    await expect(vsarr).toBeVisible();
    await expect(vsarr).toContainText('durable preservation expected');
    await expect(vsarr).toContainText('Not yet clinically reviewed');
    await expect(whole(page).locator('#algorithm--tavi-anatomy')).toContainText('anatomy established to be suitable');
    const tavi = whole(page).locator('.fc-outcome', { has: page.getByText('TAVI may be considered', { exact: true }) });
    await expect(tavi).toBeVisible();
    await expect(tavi).toContainText('surgical ineligibility established by the Heart Team');
    await expect(tavi).toContainText('suitable anatomy');
    await expect(tavi).toContainText('Not yet clinically reviewed');
  });
});
