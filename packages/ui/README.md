# @deansu/ui

Shared design system and interface components for Deansu.

## Overview

The UI package provides reusable Vue components, semantic design
tokens, and shared styling following atomic design principles.

Component documentation and interactive examples are maintained
in Storybook.

## Usage

```vue
<script setup lang="ts">
import { UiButton } from '@deansu/ui'
import '@deansu/ui/styles.css'
</script>

<template>
  <ui-button>Analyze</ui-button>
</template>
```

## Public API

| Entry point             | Purpose                                |
| ----------------------- | -------------------------------------- |
| `@deansu/ui`            | Shared components and component types. |
| `@deansu/ui/editor`     | Dedicated editor entry point.          |
| `@deansu/ui/styles.css` | Shared component styles.               |
| `@deansu/ui/tokens.css` | Shared design tokens.                  |

### Cascade inspection and source navigation

The cascade inspector presents declaration priority, conditional
findings, analysis limitations and supported substituted values.

Source navigation can connect declarations and custom property
definitions to their original locations.

The source editor exposes selection information for consumers
that coordinate editor positions with contextual findings.

Analysis and declaration ranking remain responsibilities of the
consuming application and its analysis engine.

## Requirements

- Node.js 24 or later for package development.
- Vue 3.5 or later within the supported Vue 3 peer dependency range.

Editor functionality uses CodeMirror.

## Documentation

- [Storybook](https://yansudeansu.github.io/deansu/storybook/)
- [Design system](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/design-system.md)
- [UI component architecture](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/ui.md)
- [Storybook architecture](https://github.com/yansudeansu/deansu/blob/master/docs/architecture/storybook.md)
