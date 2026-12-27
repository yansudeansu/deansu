# Development and release workflow

Deansu uses a simplified GitFlow workflow that separates ongoing
development from stable public releases.

## Branch strategy

| Branch     | Purpose                                              |
| ---------- | ---------------------------------------------------- |
| `master`   | Stable releases                                      |
| `develop`  | Integrated development and default repository branch |
| `feat/*`   | Feature development                                  |
| `fix/*`    | Bug fixes                                            |
| `chore/*`  | Maintenance and infrastructure changes               |
| `hotfix/*` | Urgent fixes to stable releases                      |

Feature, fix, and maintenance branches originate from `develop`
and target `develop` through pull requests.

Urgent production fixes originate from `master` and must be
integrated back into `develop` after release.

## Pull requests and branch protection

Both `master` and `develop` are protected branches.

Pull requests must satisfy the required checks:

- Quality and security
- Storybook

These checks aggregate the underlying validation jobs.
See [Continuous integration](./continuous-integration.md).

Branches must be up to date with their target branch, and review
conversations must be resolved before merging.

Ordinary development pull requests should use squash merging
with a Conventional Commit subject.

Release pull requests from `develop` to `master` must use merge
commits to preserve branch ancestry.

Direct pushes, force pushes, and deletion of protected branches
are not part of the normal workflow.

## Deployment environments

| Environment | Source                     | Destination           |
| ----------- | -------------------------- | --------------------- |
| Production  | `master`                   | https://deansu.jp     |
| Development | `develop`                  | https://dev.deansu.jp |
| Preview     | Other development branches | Vercel preview URLs   |

Production represents the latest stable release.

Development represents integrated but potentially unreleased
functionality.

Preview deployments allow individual changes to be reviewed
before integration.

Development and preview deployments remain protected through
Vercel deployment authentication.

Non-production website builds include a deployment indicator
and a `noindex, nofollow` robots directive.

Robots directives discourage search engine indexing but do not
provide access control.

The public Storybook deployment is generated from `master`
through GitHub Pages.

Development Storybook deployments and change-aware pull request
previews are tracked separately.

## Release cadence

Before version 1.0.0, releases are coordinated around milestones
that deliver meaningful groups of capabilities.

Package versions are updated together as part of release
preparation.

After version 1.0.0, releases should become smaller and more
frequent, following Semantic Versioning and Conventional Commit
types and breaking-change markers.

Milestones may continue to organize larger initiatives without
determining individual release dates.

## Release preparation

Prepare releases on `develop`.

Before opening a release pull request:

1. Verify the intended release scope.
2. Resolve or explicitly defer outstanding release blockers.
3. Update package versions consistently.
4. Update affected package changelogs.
5. Update the curated public root changelog.
6. Ensure public documentation matches the functionality being released.
7. Verify required quality, security, testing, and licensing checks.

The root changelog is the authoritative source of public release
notes and is presented directly on the website.

## Publishing a release

1. Open a release pull request from `develop` to `master`.
2. Verify the release contents and required checks.
3. Merge the pull request using a merge commit.
4. Verify the resulting production deployment and public Storybook.
5. Create an annotated version tag on the release commit.
6. Publish the corresponding GitHub release using the root changelog.
7. Open a synchronization pull request from `master` to `develop`
   and merge it using a merge commit.
8. Close the associated milestone when applicable.

Vercel deploys production when changes reach `master`, rather
than waiting for a version tag or GitHub release.

GitHub releases currently distribute source code. Publishing
packages to npm requires a separate explicit decision.

## Rollback and hotfixes

If a production deployment introduces a regression, restore a
previous known-good deployment through Vercel when appropriate.

A deployment rollback does not change repository history.

Correct the repository state through a reviewed revert or hotfix
pull request. Do not rewrite protected branch history.

Urgent fixes should originate from `master`, follow the required
quality checks, and be integrated back into `develop`.

Published version tags must not be moved to different commits.

## Security

Deansu is a public repository.

Credentials, access tokens, private keys, authentication cookies,
deployment bypass secrets, and private environment files must
never be committed.

Secrets must not be exposed through browser bundles, generated
artifacts, documentation, terminal output, or CI logs.

Use environment-specific secret storage when credentials are
required. Do not expose server-side secrets through client-side
environment variables.

Local environment files and Vercel project metadata are excluded
from version control.

Review changes before staging and publishing them.

## Related documentation

- [Website architecture](../architecture/website.md)
- [Storybook](../architecture/storybook.md)
- [Licensing](../architecture/licensing.md)
- [Public changelog](../../CHANGELOG.md)
