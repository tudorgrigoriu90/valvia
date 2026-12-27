/** Build-time public surface. Local previews keep their existing isolated routes. */
export function publicBuild(env: NodeJS.ProcessEnv = process.env) {
  return !['VALVIA_ATLAS_PRIVATE_PREVIEW', 'VALVIA_DRAFT_RELEASE_REHEARSAL', 'VALVIA_DRAFT_RELEASE_CANDIDATE'].some(
    (key) => env[key] === '1',
  );
}

export const MVP_LOCKED = publicBuild();
