<script setup lang="ts">
import { UiHeading, UiLink, UiText } from '@deansu/ui'

const hasBuiltLicenses = import.meta.env.PROD
</script>

<template>
  <main class="welcome-page">
    <div class="welcome-page__content">
      <ui-heading :level="1" variant="display"> Deansu design system. </ui-heading>

      <ui-text variant="lead" tone="secondary">
        The foundations and reusable Vue components behind Deansu.
      </ui-text>

      <ui-text>
        Explore our design tokens, component variants and interactive examples. Built around Atomic
        Design, accessibility and consistency.
      </ui-text>

      <nav class="welcome-page__links" aria-label="Project links">
        <ui-link href="https://deansu.jp" variant="primary"> Visit deansu.jp </ui-link>

        <ui-link href="https://github.com/yansudeansu/deansu"> View on GitHub </ui-link>
      </nav>

      <nav v-if="hasBuiltLicenses" class="welcome-page__links" aria-label="Licenses">
        <ui-link href="./LICENSE">MIT License</ui-link>
        <ui-link href="./THIRD-PARTY-LICENSES.txt">Third-party licenses</ui-link>
      </nav>
    </div>
  </main>
</template>

<style scoped>
.welcome-page {
  display: grid;
  align-content: center;
  min-height: 100vh;
  padding: clamp(var(--deansu-space-24), 5vw, var(--deansu-space-64));
}

.welcome-page__content {
  display: grid;
  gap: var(--deansu-space-24);
  width: 100%;
  max-width: var(--deansu-width-768);
  margin-inline: auto;
}

.welcome-page__content :deep(h1) {
  margin: 0;
}

.welcome-page__links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--deansu-space-24);
}
</style>
