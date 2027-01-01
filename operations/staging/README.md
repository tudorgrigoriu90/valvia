# Valvia private staging

The private Google-authenticated staging site and Under Review workspace are separate from public Valvia. Use them for experimentation and provisional review. Review decisions remain private; the public site is built separately and published only after the owner explicitly approves its tested CI run.

- [Simple staging and release workflow](../../docs/decisions/simple-staging-release.md)
- [Private hosted review service](hosted/README.md)
- [Under Review workspace](../../docs/under-review-workspace.md)
- [Staging candidate rotation](../../docs/decisions/staging-candidate-rotation.md)

Existing local fixtures exercise legacy review and rollback behavior without touching either website. They are test tools, not a separate mandatory release approval system. Run `node --test tests/*.test.mjs hosted/tests/*.test.mjs` with Node 24 and the existing dependencies. Never put patient data, private comments, Google credentials or actual prototype artwork in public source or artifacts.
