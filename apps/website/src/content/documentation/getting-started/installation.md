---
title: Installation
description: Set up Deansu locally and run the command-line interface from source.
keywords:
  - install
  - setup
  - download
  - npm
  - pnpm
  - Node.js
  - requirements
  - build from source
  - terminal
  - shell
  - Bash
  - Zsh
---

Deansu is currently in early development and has not yet been published
to npm. You can try the CLI today by building it from source.

## Requirements

- Node.js 24.15.0 or later within the 24.x release series.
- pnpm.

## Run Deansu from source

Clone the stable release branch of the Deansu repository, install
its dependencies and build the workspace:

```sh
git clone --branch master https://github.com/yansudeansu/deansu.git
cd deansu
pnpm install
pnpm build
```

The `master` branch contains stable releases. The default repository
branch, `develop`, contains ongoing development and may include
unreleased functionality.

Verify that the CLI is available:

```sh
node packages/cli/dist/bin.js --version
```

Display the available commands:

```sh
node packages/cli/dist/bin.js --help
```

## Analyze a project

From the Deansu checkout, provide the path to the project you want
to analyze:

```sh
node packages/cli/dist/bin.js analyze /path/to/your/project
```

No project configuration is required to run an analysis.

To customize discovery or resource acquisition, create an optional
`deansu.config.json` file in the directory being analyzed.

See [project configuration](/docs/configuration) for supported
settings and examples.

## Using the `deansu` command

If you use Bash or Zsh, you can optionally define a shell function
from the root of your Deansu checkout:

```sh
DEANSU_CHECKOUT="$PWD"

deansu() {
  node "$DEANSU_CHECKOUT/packages/cli/dist/bin.js" "$@"
}
```

You can then navigate to another project and use:

```sh
deansu analyze .
```

This function is available for the current shell session. It does
not install Deansu globally.

The remaining documentation uses the `deansu` command for brevity.
