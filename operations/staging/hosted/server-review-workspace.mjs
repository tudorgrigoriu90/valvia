import { openWorkspace } from './workspace/route.mjs';
// Explicit alternate entry point for the separately verified review candidate.
// Existing browse-only unit continues using server.mjs until owner authorizes
// a verified transition. This file has no publishing or upload functionality.
import { ReviewStore } from './review-store.mjs';
import { start } from './server.mjs';

try {
  start({
    createWorkspace: openWorkspace,
    createReview: ({ census, expected }) =>
      new ReviewStore({ filename: '/var/lib/valvia-staging-review/review.sqlite', census, expected }),
  });
} catch {
  process.stderr.write('Private provisional review refused unsafe configuration or candidate\n');
  process.exitCode = 1;
}
