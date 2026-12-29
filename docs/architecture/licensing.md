# Licensing

## Purpose

Deansu is distributed under the MIT license.

The repository maintains a consistent project license while preserving
third-party copyright notices and applicable dependency license terms.

License handling is shared across the monorepo rather than implemented
independently by each application or package.

## Project license

The root `LICENSE` file is the canonical Deansu license.

Workspace package manifests declare the MIT license.

Publishable packages retain their own copy of the project license so
that independently distributed packages contain the appropriate
license text.

Private applications are covered by the repository license.

Their production distributions include a copy of the project license
when built for independent deployment.

License copies must remain consistent with the canonical root license.

## Dependency inventory

The repository provides a shared license check:

```sh
pnpm license:check
```

The implementation is located at:

```text
scripts/check-licenses.mjs
```

The check verifies workspace license consistency and reviews the
license expressions reported by pnpm for installed dependencies.

Dependency license expressions outside the recognized policy require
review before being accepted.

An accepted license expression does not automatically establish
compatibility with every form of distribution or every intended use.

The dependency inventory and distribution-specific license notices
serve different purposes.

The inventory includes development tooling and other installed packages
that may not be included in a production distribution.

## Distribution boundaries

License handling depends on how workspace projects are built and
distributed.

| Workspace package         | Distribution method          |
| ------------------------- | ---------------------------- |
| `@deansu/website`         | Bundled static application   |
| `@deansu/storybook`       | Bundled static documentation |
| `@deansu/ui`              | Bundled component library    |
| `@deansu/adapter-angular` | TypeScript compilation       |
| `@deansu/adapter-css`     | TypeScript compilation       |
| `@deansu/adapter-html`    | TypeScript compilation       |
| `@deansu/adapter-react`   | TypeScript compilation       |
| `@deansu/adapter-svelte`  | TypeScript compilation       |
| `@deansu/adapter-utils`   | TypeScript compilation       |
| `@deansu/adapter-vue`     | TypeScript compilation       |
| `@deansu/cli`             | TypeScript compilation       |
| `@deansu/contracts`       | TypeScript compilation       |
| `@deansu/core`            | TypeScript compilation       |
| `@deansu/node`            | TypeScript compilation       |

The TypeScript-only packages currently compile their own source files
without bundling installed dependency implementations.

They retain their project license and declare their dependencies through
package manifests.

If a package introduces bundled or copied third-party code, its
distribution license requirements must be reviewed accordingly.

## Bundled distributions

Vite generates `bundled-licenses.json` for bundled production builds.

The shared generator is located at:

```text
scripts/generate-licenses.mjs
```

The generator combines the bundler's dependency metadata with the
installed package inventory.

For identified packages, it collects available upstream license,
copyright, and notice files.

Duplicate notice text is removed while preserving the original
license content.

The build fails when a required installed package cannot be identified
or its license text is missing without a reviewed supplemental notice.

The generator also supports additional package names when distribution
content is not fully represented by Vite's bundle report.

Storybook uses this capability for selected prebuilt framework and
addon assets.

Prebuilt assets may include dependencies that are not individually
represented in the bundle report.

Storybook maintains reviewed supplemental license files under
`apps/storybook/licenses`. These include the upstream Apache-2.0
license for Fuse.js version 3.6.1.

The notice generator also collects embedded legal comments from the
prebuilt Storybook manager and addon assets.

Supplemental license records identify the reviewed Storybook version
and the exact upstream package version. Changes to the reviewed
Storybook version require these records to be reassessed.

Original supplemental license files are retained in the repository
so production builds do not need to retrieve them from the network.

## Missing upstream license text

A declared license expression and the corresponding license text are
distinct pieces of licensing evidence.

When a distributed dependency declares a recognized license but omits
its license text:

1. Inspect the published package and its corresponding upstream release.
2. Search upstream history and existing issues for the original notice.
3. Request clarification from the upstream maintainer when necessary.
4. Review the distribution requirements before accepting a supplemental
   notice.
5. Obtain the standard license terms from a recognized source when the
   original text remains unavailable.
6. Preserve verified attribution without inventing copyright statements
   or years.

Reference guidance:

- [Licensed](https://github.com/licensee/licensed), an open-source
  dependency license compliance tool.
- [Open Source Initiative: MIT License](https://opensource.org/license/mit).

Supplemental notices do not establish licensing permission for
dependencies without a verified license declaration.

### Supplemental notice records

An affected workspace may maintain a `licenses/supplemental.json`
manifest alongside its reviewed notice files.

Each record identifies the exact package name, version, license
identifier, archive source, integrity, notice file, upstream tracking
reference, and reason for the supplemental notice.

The generator verifies the recorded integrity against the dependency
lockfile and checks the reported license identifier.

Supplemental notices are included in the generated third-party notices
with an explicit build warning.

Duplicate, unused, redundant, empty, or mismatched supplemental
notices cause license generation to fail and require review.

This mechanism is distinct from the prebundled asset records used
by Storybook.

Supplemental notice files are workspace build inputs and must be
retained in version control.

### Current supplemental notices

The website includes `locate-character@3.0.0` through the Svelte
compiler dependency.

The published package declares MIT and identifies Rich Harris as its
author, but the original license text and copyright notice are absent
from the reviewed package and corresponding upstream release.

The supplemental notice preserves the available attribution and
reproduces the standard MIT terms for reference.

Upstream tracking:

https://github.com/Rich-Harris/locate-character/issues/1

The original copyright notice remains unavailable. The supplemental
notice does not establish complete legal compliance or replace a
qualified legal assessment of distribution requirements.

Reassess the record when the dependency changes or upstream provides
the missing notice.

## Generated artifacts

Bundled builds generate three license-related artifacts:

| File                       | Purpose                          |
| -------------------------- | -------------------------------- |
| `LICENSE`                  | Canonical Deansu project license |
| `THIRD-PARTY-LICENSES.txt` | Third-party licenses and notices |
| `bundled-licenses.json`    | Dependency metadata from Vite    |

These files are generated in their respective distribution directories:

```text
apps/website/dist/
apps/storybook/storybook-static/
packages/ui/dist/
```

They are generated as part of the production build rather than
maintained manually.

A distribution without identified bundled third-party packages
explicitly states this in its notice file.

The UI library currently externalizes Vue rather than bundling it.

Future changes to the library's bundle dependencies will therefore be
reflected in its generated license metadata.

## Source availability requirements

Some third-party licenses require additional distribution information,
including information about obtaining corresponding source code.

The notice generator maintains explicit source references for identified
MPL-2.0 packages.

When an MPL-2.0 package does not have a reviewed corresponding-source
reference, license generation fails.

For example, Storybook's accessibility tooling includes `axe-core`
version `4.14.1`, which is distributed under MPL-2.0.

The corresponding source reference for this version is:

https://github.com/dequelabs/axe-core/releases/tag/v4.14.1

Source references must be reviewed when dependency versions change.

Third-party license obligations remain distinct from the MIT license
covering Deansu's own source code.

## Turborepo integration

License generation forms part of the production build tasks.

Shared build cache inputs include:

- The canonical root license.
- The license generator.
- The workspace dependency lockfile.
- The root package metadata and workspace configuration.

Changes to these inputs therefore invalidate the relevant build cache.

Generated license files are included in the cached distribution output.

## Continuous integration

The repository CI workflow runs the license consistency check as part
of static validation, independently of the workspace build.

After building, CI verifies that each bundled distribution contains:

- A project license matching the canonical root license.
- A non-empty third-party notice file.
- A non-empty bundled dependency metadata file.

Storybook distributions retain their license artifacts across stable,
development, and pull request deployments.

Publication validates the required files before accepting replacement
distributions and verifies the stable distribution before assembling
the GitHub Pages artifact.

License generation failures prevent successful builds of the affected
distributions.

License verification failures prevent the GitHub Pages deployment
and fail the required repository quality checks.

The public website uses Vercel's independent Git integration.
Its build includes license generation, but the GitHub Actions
verification job is not a separate Vercel deployment gate.

See [Continuous integration](../development/continuous-integration.md)
and [Website architecture](./website.md).

## Public access to notices

The production website links to its distributed project license and
third-party notice file from the footer.

The corresponding files are:

```text
/LICENSE
/THIRD-PARTY-LICENSES.txt
```

Storybook exposes its notices relative to its public deployment path:

https://yansudeansu.github.io/deansu/storybook/LICENSE

https://yansudeansu.github.io/deansu/storybook/THIRD-PARTY-LICENSES.txt

The Storybook welcome page and GitHub Pages root document provide links
to these notices.

Generated notice links are exposed by the applications in production
builds.

## Package publication

Before publishing an independently distributed package, inspect its
actual package archive.

Verify that it contains the intended public entry points, project
license, and applicable third-party notices.

Review any bundled dependency changes and ensure that required
corresponding-source information remains accurate.

Publication remains subject to the project's release process.

## Maintenance

When introducing or updating dependencies:

- Review the dependency's license expression and upstream license text.
- Determine whether the dependency is distributed or used only during
  development.
- Review applicable notice and source availability requirements.
- Update reviewed source references when necessary.
- Run the shared license check and rebuild affected distributions.
- Inspect generated notices before release.

Automated checks improve consistency and make license changes visible.

They do not provide a complete legal assessment of dependency use,
distribution requirements, or license compatibility.
