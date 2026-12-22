import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { everyPath, walkPath } from '../../core/content/decision-path';
import { loadContent } from '../../core/content/loader';
import { buildNavigation } from '../../core/navigation/tree';

// CH-113: every redrawn algorithm on the site is an interactive decision tree that can be walked to an outcome
// and reset. Per-pathway clinical checks live in the unit tests and docs/algorithm-paths.md.

const { bundle } = loadContent(resolve(import.meta.dirname, '../..'));
const navigation = buildNavigation(bundle.topics);
const algorithms = [...bundle.topics.values()].flatMap((topic) =>
  (topic.blocks ?? []).flatMap((block) =>
    block.type === 'algorithm-reference' && block.flowchart !== undefined
      ? [{ url: navigation.urlPath(topic.id), id: block.id, title: block.title, flowchart: block.flowchart }]
      : [],
  ),
);

test('finds the redrawn algorithms in the content', () => {
  expect(algorithms.length).toBeGreaterThan(20);
});

for (const { url, id, title, flowchart } of algorithms) {
  // Multi-selection openings have their own acceptance tests.
  if (flowchart.parallelStart !== undefined) continue;
  test(`${title} (${url}#${id}) walks to an outcome and starts again`, async ({ page }) => {
    await page.goto(url);
    const tree = page.locator(`section#${id} [data-decision-tree]`);
    const cards = tree.locator('[data-dt-path] > .dt-card');
    const initial = walkPath(flowchart, []).steps.length;
    await expect(cards).toHaveCount(initial);

    const first = everyPath(flowchart)[0];
    if (first === undefined) throw new Error('algorithm without a pathway');
    for (const answer of first.answers) {
      await cards
        .last()
        .locator(`[data-dt-choice="${String(answer)}"]`)
        .click();
    }
    const end = walkPath(flowchart, first.answers);
    await expect(cards).toHaveCount(end.steps.length);
    await expect(cards.last()).toHaveAttribute('data-dt-state', 'end');
    await expect(cards.last().locator('.dt-text')).toHaveText(end.current.text);

    if (first.answers.length === 0) {
      // A sequence of steps without questions: shown whole, nothing to reset.
      await expect(tree.getByRole('button', { name: 'Start again' })).toHaveCount(0);
      return;
    }
    await tree.getByRole('button', { name: 'Start again' }).click();
    await expect(cards).toHaveCount(initial);
  });
}
