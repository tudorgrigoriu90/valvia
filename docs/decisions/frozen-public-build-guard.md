# Public build isolation

The separate public build must contain no private staging review UI, credentials, prototypes or review records. CI validates every regular path and file, scans reserved private markers (including bounded decompressed data), then re-verifies the exact tree after browser tests and before uploading any artifacts. The exact scanned public tree is sealed into one tar. The Insights fixture remains separate, synthetic and non-publishing.

PRs cannot request publication. On a first-attempt current-main push or manual CI, the native `github-pages` approval gate protects the same-run sealed artifact, and deployment can occur only after all three CI jobs succeeded and the owner explicitly approves. The required Sonar and other CI checks remain protected-merge gates. See [simple staging and release](simple-staging-release.md).
