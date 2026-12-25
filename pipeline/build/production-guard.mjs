// Never run a normal deployable build against a local review or rehearsal profile.
if (
  process.env.VALVIA_ATLAS_PRIVATE_PREVIEW === '1' ||
  process.env.VALVIA_DRAFT_RELEASE_REHEARSAL === '1' ||
  process.env.VALVIA_DRAFT_RELEASE_CANDIDATE === '1'
) {
  throw new Error(
    'Production build is forbidden with local review/rehearsal flags; use the isolated local build instead.',
  );
}
