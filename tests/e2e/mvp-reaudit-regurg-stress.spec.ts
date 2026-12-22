import { expect, test, type Page } from '@playwright/test';

const topics = [
  ['MR', 'valvular-heart-disease/mitral-valve-disease/mitral-regurgitation/primary-mr-severity-grading/'],
  ['AR', 'valvular-heart-disease/aortic-valve-disease/aortic-regurgitation/aortic-regurgitation-severity-grading/'],
] as const;
const path = (page: Page) => page.locator('#algorithm [data-dt-path]');
const button = (page: Page, name: string | RegExp) => path(page).getByRole('button', { name, exact: true });
const end = (page: Page) => path(page).locator('[data-dt-state="end"]');
const unresolved = 'Conflict unresolved, data incomplete or reliability uncertain';

for (const [valve, url] of topics) {
  test(`C07 ${valve}: opposing specific criteria and quantitative bands cannot issue an unreconciled grade`, async ({
    page,
  }) => {
    await page.goto(url + '#algorithm');
    await button(page, 'No, chronic presentation established').click();
    await button(page, 'Yes, severe').click();
    await button(page, '2–3 criteria').click();
    await button(page, new RegExp(`\\(${valve} grade I\\)$`)).click();
    await expect(end(page)).toHaveCount(0);
    await expect(path(page)).toContainText('document which measures remain reliable and why');
    await expect(path(page).getByRole('button', { name: /^Concordant evidence/ })).toHaveCount(0);
    await button(page, unresolved).click();
    await expect(end(page)).toContainText(`Indeterminate ${valve}`);
    await expect(end(page)).toContainText('Reacquire targeted views and Doppler measurements');
    await expect(end(page)).toContainText('TEE');
    await expect(end(page)).toContainText('CMR');
    await expect(end(page)).toContainText(valve === 'MR' ? 'non-holosystolic MR' : 'eccentric jet');
    if (valve === 'MR') {
      await expect(end(page)).toContainText('low flow can give a small regurgitant volume');
    }
    await button(page, `Discordance explained; the remaining reliable evidence supports mild ${valve}`).click();
    await expect(end(page)).toContainText(`Mild ${valve}`);
    await button(page, 'Yes, mild').click();
    await button(page, '2–3 criteria').click();
    await button(page, new RegExp(`\\(${valve} grade IV\\)$`)).click();
    await expect(end(page)).toHaveCount(0);
    await expect(path(page).getByRole('button', { name: /^Concordant evidence/ })).toHaveCount(0);
    await button(page, unresolved).click();
    await expect(end(page)).toContainText(`Indeterminate ${valve}`);
    // Acute suspicion clears downstream decisions and retains the urgent assessment.
    await button(page, 'Yes or uncertain').click();
    await expect(end(page)).toContainText('Urgent clinical and imaging assessment; chronic grading not applicable');
    await expect(button(page, unresolved)).toHaveCount(0);
  });

  test(`C07 ${valve}: concordant mild, severe and intermediate cases retain their grading paths`, async ({ page }) => {
    await page.goto(url + '#algorithm');
    await button(page, 'No, chronic presentation established').click();
    await button(page, 'Yes, mild').click();
    await button(page, /^≥4 criteria/).click();
    await button(page, `Concordant evidence supports mild ${valve} (specific criteria)`).click();
    await expect(end(page)).toContainText(`Mild ${valve}`);
    await button(page, 'Yes, severe').click();
    await button(page, /^≥4 criteria/).click();
    await button(page, `Concordant evidence supports severe ${valve} (specific criteria)`).click();
    await expect(end(page)).toContainText(`Severe ${valve}`);
    await button(page, new RegExp(`^Neither: intermediate values `)).click();
    await button(page, new RegExp(`\\(${valve} grade III\\)$`)).click();
    await path(page).locator('[data-dt-node="grade-3"]').getByRole('button', { name: 'No', exact: true }).click();
    await button(page, `Concordant evidence supports moderate ${valve}`).click();
    await expect(end(page)).toContainText(`Moderate ${valve}`);
    await page.locator('#algorithm').getByText('Whole algorithm, all branches').click();
    await expect(page.locator('#algorithm details.fc-whole')).toContainText('Conflict unresolved');
    await expect(page.locator('#algorithm details.fc-whole')).toContainText('no unexplained discrepancy remains');
  });
}

test('C10: equal invasive exercise mPAP/CO slopes with different PAWP/CO slopes imply different possibilities, not PAH', async ({
  page,
}) => {
  for (const topic of ['exercise-echo-in-ph', 'haemodynamic-definitions-of-ph']) {
    await page.goto(`pulmonary-hypertension-and-right-heart/${topic}/#exercise-mechanism`);
    const mechanism = page.locator('#exercise-mechanism');
    await expect(mechanism).toContainText('>3 mmHg·min/L');
    await expect(mechanism).toContainText('PAWP/CO slope >2 mmHg·min/L');
    await expect(mechanism).toContainText(/mPAP\/CO 4 and PAWP\/CO 1|mPAP\/CO 4 with PAWP\/CO 1/);
    await expect(mechanism).toContainText(/mPAP\/CO 4 and PAWP\/CO 3|mPAP\/CO 4 with PAWP\/CO 3/);
    await expect(mechanism).toContainText('early pulmonary vascular limitation');
    await expect(mechanism).toContainText('left-sided filling pressure contribution');
    await expect(mechanism).toContainText(/Neither .* alone .*PAH/);
    await expect(mechanism).toContainText(/single exercise echo sPAP/);
    await expect(
      page.locator(topic === 'exercise-echo-in-ph' ? '#exercise-ase-phenotype' : '#exercise-ase-context'),
    ).toContainText('3.0–3.5 mmHg·min/L');
    await expect(page.locator('.review-banner')).toContainText('Not yet clinically reviewed');
  }
});
