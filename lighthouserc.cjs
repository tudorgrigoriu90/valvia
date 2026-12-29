/**
 * Lighthouse CI budgets (TS-05.2.1, NFR-02): blocking in CI.
 * Pages are served by the E2E static server under the production base path.
 */
const base = `http://localhost:4323${process.env.VALVIA_BASE ?? '/valvia/'}`;
// Owner-approved 2026-12-29: the reviewed first-visit Insights invitation
// has a 64 KiB script budget and 2.5-second final-paint budget. Preserve
// 50 KiB and 1.5 seconds for every other build, and all score/layout limits.
const activeInsights =
  process.env.VALVIA_INSIGHTS_MODE === 'active' &&
  process.env.VALVIA_INSIGHTS_APPROVAL === 'reviewed-v1' &&
  process.env.VALVIA_INSIGHTS_MISSES === 'reviewed-v1' &&
  Number(process.env.VALVIA_INSIGHTS_REVISION) >= 2 &&
  process.env.VALVIA_ATLAS_PRIVATE_PREVIEW !== '1' &&
  process.env.VALVIA_DRAFT_RELEASE_REHEARSAL !== '1' &&
  process.env.VALVIA_DRAFT_RELEASE_CANDIDATE !== '1';
module.exports = {
  ci: {
    collect: {
      startServerCommand: 'PORT=4323 npx tsx tests/e2e/static-server.ts',
      startServerReadyPattern: 'serving',
      url: [
        base,
        `${base}valvular-heart-disease/mitral-valve-disease/mitral-regurgitation/primary-mr-severity-grading/`,
        `${base}chamber-size-and-function/right-ventricle/rv-dimensions/`,
      ],
      numberOfRuns: 1,
      settings: {
        preset: 'perf',
        formFactor: 'mobile',
        chromeFlags: '--headless=new --no-sandbox',
      },
    },
    assert: {
      assertions: {
        'categories:performance': ['error', { minScore: 0.95 }],
        'largest-contentful-paint': ['error', { maxNumericValue: activeInsights ? 2500 : 1500 }],
        'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],
        'resource-summary:script:size': ['error', { maxNumericValue: activeInsights ? 65536 : 51200 }],
      },
    },
    upload: { target: 'filesystem', outputDir: '.lighthouseci' },
  },
};
