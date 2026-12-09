Describe the problem and resulting behavior.

Release to `main` (complete for a `dev` → `main` PR):

- [ ] Changes were reviewed on `dev`.
- [ ] Automated checks and affected flow testing passed for this commit.
- [ ] QA explicitly approved this tested version (record reviewer/confirmation and commit below).
- [ ] The user authorized the production release.

Tested commit and QA confirmation:

Validation:

- [ ] Relevant checks passed with dummy identities and no production secrets.
- [ ] Authorization, ownership, inputs, retries and abuse limits reviewed.
- [ ] Cross-account access tested when private data or permissions change.
- [ ] Browser storage, analytics and uploads reviewed for personal data exposure.
- [ ] Dependencies and lifecycle scripts reviewed when the lockfile changes.
- [ ] Migration rollout, backup and recovery requirements recorded when applicable.

Security review: list the actors, data, entry points, enforced boundary, failure behavior and remaining limits. Update the security checklist evidence when a control is verified.
