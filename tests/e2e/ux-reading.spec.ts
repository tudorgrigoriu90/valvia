import { expect, test } from '@playwright/test';
import { loadContent } from '../../core/content/loader';
import { buildNavigation } from '../../core/navigation/tree';
import { NOTE_LAYOUTS } from '../../site/lib/structured-note-layouts';

const { bundle } = loadContent(process.cwd());
const navigation = buildNavigation(bundle.topics);
const normalize = (text: string) => text.replace(/\s+/gu, ' ').trim();

for (const key of Object.keys(NOTE_LAYOUTS)) {
  const [topicId = '', blockId = ''] = key.split('#');
  const canonical = bundle.topics.get(topicId)?.blocks?.find(({ id }) => id === blockId);
  if (canonical?.type !== 'note') throw new Error(`Missing fixture: ${key}`);
  const original = canonical.text;
  test(`U04: ${key} renders the approved text once, in order, preserving punctuation and qualification`, async ({
    page,
  }) => {
    await page.goto(`${navigation.urlPath(topicId)}#${blockId}`);
    const scope = page.locator(`#${blockId}`);
    const note = scope.locator('.structured-note');
    await expect(note).toBeVisible();
    await expect(scope.locator('.note')).toHaveCount(1);
    expect(normalize(await note.innerText())).toBe(normalize(original));
    const fragments = await note.locator('[data-note-fragment]').allTextContents();
    expect(normalize(fragments.join(' '))).toBe(normalize(original));
    await expect(scope.locator('.source-chip').first()).toBeVisible();
    await expect(page.locator('.review-status')).toHaveText('Last reviewed: 2026-12-23');
    if (key === 'endocarditis-surgical-thresholds#other-indications') {
      await expect(note.getByRole('listitem')).toHaveCount(3);
      await expect(note.getByRole('listitem').nth(1)).toContainText('locally uncontrolled infection');
      await expect(note.locator('.structured-note__qualification')).toContainText('after a neurological event');
    }
    await page.emulateMedia({ media: 'print' });
    await expect(note).toBeVisible();
    expect(normalize(await note.innerText())).toBe(normalize(original));
  });
}

test('U04: notes without explicit metadata remain intact prose', async ({ page }) => {
  await page.goto('cardiac-masses-and-embolic-sources/lv-thrombus/#lv-thrombus-timing');
  const canonical = bundle.topics.get('lv-thrombus')?.blocks?.find(({ id }) => id === 'lv-thrombus-timing');
  if (canonical?.type !== 'note') throw new Error('Missing fixture');
  await expect(page.locator('#lv-thrombus-timing p.note')).toHaveText(canonical.text);
});

test('U05: marker and wrapped text start together at narrow and wide widths, including enlarged text', async ({
  page,
}) => {
  await page.goto(
    'valvular-heart-disease/infective-endocarditis/endocarditis-surgical-thresholds/#right-sided-indications',
  );
  for (const width of [320, 360, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    for (const textSize of ['100%', '150%']) {
      await page.evaluate((size) => {
        document.documentElement.style.fontSize = size;
      }, textSize);
      const items = page.locator('#right-sided-indications .checklist li[data-plain]');
      expect(await items.count()).toBeGreaterThan(0);
      for (const item of await items.all()) {
        const marker = item.locator('.checklist__marker');
        await expect(marker).toHaveAttribute('aria-hidden', 'true');
        await expect(item.locator('.checklist__text')).toBeVisible();
        const bounds = await item.evaluate((element) => {
          const marker = element.querySelector('.checklist__marker')?.getBoundingClientRect();
          const text = element.querySelector('.checklist__text')?.getBoundingClientRect();
          return {
            rowDiff: Math.abs((marker?.top ?? 0) - (text?.top ?? 0)),
            gap: (text?.left ?? 0) - (marker?.right ?? 0),
          };
        });
        expect(bounds.rowDiff).toBeLessThan(2);
        expect(bounds.gap).toBeGreaterThanOrEqual(0);
      }
    }
  }
  await page.goto('valvular-heart-disease/infective-endocarditis/endocarditis-tte-tee-indications/');
  const classified = page.locator('#ie-recommendations .checklist li.checklist__item--favourable').first();
  await expect(classified.locator('.checklist__badge')).toBeVisible();
  await expect(classified.locator('.checklist__marker')).toHaveCount(0);
  await expect(page.locator('#echo-recommendations li[data-plain] .checklist__text').first()).toContainText(
    'use TTE as the first-line echocardiographic test.',
  );
});
