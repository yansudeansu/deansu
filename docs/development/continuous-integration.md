# Continuous integration

Deansu uses GitHub Actions to validate workspace changes, publish
Storybook distributions, and report pull request preview availability.

The CI workflow is defined in `.github/workflows/ci.yml`. Shared
toolchain setup is defined in `.github/actions/setup-workspace/action.yml`.

## Workflow execution

CI runs for pushes and pull requests targeting `master` and `develop`,
and supports manual execution.

Superseded workflow runs for the same Git reference are canceled.

Independent validation jobs execute concurrently. Each validation runner
uses the pinned Node.js and pnpm toolchain and installs dependencies
with the frozen workspace lockfile.

## Validation jobs

| Job                  | Responsibility                                                                                                  |
| -------------------- | --------------------------------------------------------------------------------------------------------------- |
| Static checks        | Peer dependencies, dependency audit, license consistency, formatting, and linting                               |
| Build and typecheck  | Production builds, workspace typechecking, integration test typechecking, and distribution license verification |
| Repository tests     | Two shards of the shared Vitest test suite with coverage                                                        |
| Merge coverage       | Validate shard reports and generate consolidated coverage                                                       |
| Storybook tests      | Independent Chromium, Firefox, and WebKit browser test jobs                                                     |
| Quality and security | Aggregate repository validation results                                                                         |
| Storybook            | Aggregate Storybook browser test results                                                                        |

Turborepo maintains dependency-aware build ordering.

Repository test runners build the library packages before executing
tests. Storybook test runners build the dependencies of the Storybook
workspace project.

## Required checks

Both protected branches require the following checks:

- Quality and security
- Storybook

The aggregate jobs retain these stable check names independently of
the underlying validation job structure.

An aggregate check succeeds only when all of its required validation
jobs succeed. Failed, canceled, or skipped dependencies do not satisfy
the aggregate check.

Matrix jobs disable fail-fast behavior so that independent shards
and browsers can report their results even when another fails.

See the [development and release workflow](./release-workflow.md).

## Repository tests and coverage

The shared Vitest configuration discovers package tests, website tests,
UI tests, and repository integration tests.

CI divides these tests into two shards. Each shard executes its assigned
tests once with V8 coverage enabled and produces a Vitest blob report.

The merge job downloads both reports, verifies their presence, and
merges their coverage maps without executing the tests again.

The existing coverage configuration defines source inclusion,
exclusion, and reporting behavior.

The consolidated coverage artifact contains the HTML report, LCOV data,
and JSON coverage summary. Coverage results are also reported in the
workflow logs.

Coverage artifacts and intermediate shard reports are retained for
seven days.

The following commands support repository test execution:

```sh
pnpm test
pnpm test:coverage
```

The CI-specific commands are:

```sh
pnpm test:ci --shard=1/2 --outputFile.blob=.vitest/ci-reports/shard-1.json
pnpm test:ci --shard=2/2 --outputFile.blob=.vitest/ci-reports/shard-2.json
pnpm test:ci:merge
```

The merge command expects the reports from both shards to be available
in `.vitest/ci-reports/`.

## Storybook browser tests

Storybook tests execute independently for Chromium, Firefox, and WebKit.
Each CI runner installs only its assigned browser and the required
operating system dependencies.

Local Storybook test execution uses all configured browsers by default.

Set `STORYBOOK_BROWSER` to select an individual browser:

```sh
STORYBOOK_BROWSER=chromium pnpm --filter @deansu/storybook test
```

Supported values are `chromium`, `firefox`, and `webkit`.
Invalid values are rejected.

Turborepo includes the browser selection in the Storybook test task
hash to distinguish browser-specific results.

See [Storybook](../architecture/storybook.md).

## Caching

### Dependencies

The shared workspace setup action enables pnpm dependency store caching.

Every validation runner still performs a frozen-lockfile installation.
Restoring cached dependencies does not replace dependency installation
or validation.

### Build outputs

CI persists Turborepo build artifacts through GitHub Actions caching.

The dedicated build cache directory is `.turbo/ci-build/`.

Cache keys distinguish the runner operating system, architecture,
toolchain configuration, dependency configuration, Turbo configuration,
runner role, and Git commit.

Compatible cache entries from previous commits can be restored.
Turborepo task hashes determine whether individual build outputs
remain valid.

Shared build inputs include the root TypeScript configuration,
package metadata, workspace configuration, dependency lockfile,
canonical license, and license generator.

The website additionally tracks its deployment environment variables
and root changelog.

Build and typecheck tasks within the workspace build job share the
same build cache to avoid redundant dependency builds.

Generated distribution license files remain part of the cached
build outputs.

See [Licensing](../architecture/licensing.md).

### Validation results

Lint and typecheck tasks do not use cached task results.

Repository tests, coverage aggregation, and Storybook browser tests
execute directly rather than restoring cached Turbo test results.

Formatting, dependency auditing, peer dependency checks, and license
verification also execute on every applicable CI run.

Playwright browser binaries are not persisted in a separate CI cache.

## Adding workspace packages

New library packages participate in dependency-aware builds through
the workspace configuration and Turborepo task definitions.

Tests that follow the shared Vitest discovery conventions participate
in repository test sharding without requiring package-specific CI jobs.

Packages should define the applicable build, lint, typecheck, and test
scripts consistently with the existing workspace packages.

Additional build inputs must be declared when a package depends on
shared files or environment variables outside its default task inputs.

Changes to test discovery, coverage inclusion, or distribution
licensing requirements must also be reflected in the relevant shared
configuration.

## Deployment

### Affected preview targets

The workspace build job uses `scripts/affected-previews.mjs` to
identify affected website and Storybook preview targets.

Detection accounts for transitive workspace dependencies and shared
build inputs. Pull request changes are evaluated against their
merge base.

Detection controls preview publication, not required validation.
All existing build, quality, security, and browser checks remain
applicable.

If detection fails, both preview targets are conservatively considered
affected.

### Storybook publication

CI uploads Storybook distributions for persistent environments and
affected same-repository pull requests.

Preview decisions and distribution artifacts are retained for seven days.

The separate `Publish Storybook` workflow reconciles the generated
`gh-pages` branch using successful CI runs and current source revisions.

GitHub Pages deployment is authorized from `develop`. Stable Storybook
content continues to originate from `master`.

Publication failures do not change the required CI check results.
Invalid or unavailable replacement distributions do not replace
existing valid distributions.

### Preview notifications

The `Preview Comments` workflow maintains one Deansu preview comment
per applicable pull request.

It reconciles preview availability after CI completion, Storybook
publication, website deployment updates, and pull request events.

Notification failures remain independent of validation and publication.

### Security boundaries

Publication and notification workflows execute trusted scripts from
the default branch without installing pull request dependencies.

Downloaded distributions are treated as data rather than executable
workflow code.

Fork pull requests retain ordinary CI validation but are excluded
from privileged Storybook publication and preview comment processing.

Repository workflow permissions remain read-only by default.
Additional permissions are scoped to the jobs that require them.

### Recovery

Inspect the relevant CI, publication, or notification workflow logs
when a preview is unavailable.

Rerun CI when the required distribution artifacts are missing or
expired. The publication and notification workflows also support
manual execution from the default branch.

The public website is deployed independently through Vercel.

See [Storybook](../architecture/storybook.md) and
[Website architecture](../architecture/website.md).
