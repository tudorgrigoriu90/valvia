import { openWorkspace } from './workspace/route.mjs';
// A separately installed, owner-authorized fixed policy successor only.
// This is not the current hosted entry point. It refuses to open until the
// exact independently verified root binding and migrated database receipt exist.
import { ReviewStore } from './review-store.mjs';
import { start } from './server.mjs';

try {
  start({
    createWorkspace: openWorkspace,
    policyRotation: true,
    createReview: ({ census, expected, expectedRotation }) =>
      new ReviewStore({
        filename: '/var/lib/valvia-staging-review/review-policy-v3.sqlite',
        census,
        expected,
        expectedRotation,
      }),
  });
} catch {
  process.stderr.write('Private successor refused unsafe configuration or migration\n');
  process.exitCode = 1;
}
