# Development and release workflow

## Working branch

- Make all new changes on `dev`, or on a feature branch created from `dev` that is merged back into `dev`.
- Start by checking the current branch and working tree. Preserve unrelated changes.
- Push development updates to `origin/dev` for review. Do not commit or push directly to `main`.
- `main` is production. Do not deploy a development branch to production or promote a preview as a shortcut around review.

## Testing and QA

- Run checks appropriate to the change and the repository's required checks. Application changes normally require typecheck, relevant regression tests and a production build. Verify the affected browser flow when available.
- Report the tested commit, results and any unverified behavior. Passing automated tests alone is not QA approval.
- Wait for explicit QA confirmation from the user or designated QA reviewer before promoting changes to `main`. Record the confirmation and tested commit in the release PR.
- If code changes after QA approval, retest the affected behavior and obtain QA confirmation for the updated version.

## Production release

- After testing and QA confirmation, prepare a `dev` to `main` pull request. Merge only when the user has authorized the release and required CI checks pass.
- Check the resulting production deployment and affected flows. Keep `dev` synchronized with released changes without rewriting history.
- Development work does not authorize production database migrations or changes to production data, credentials, hosting regions or service configuration. Stage migration files on `dev`; apply production changes only as part of the approved release.
- Do not assume Preview uses an isolated database. Verify its configuration before running tests that write data; use disposable test data and an isolated environment.
