<script setup lang="ts">
import { UiBadge, UiHeading, UiText } from '@deansu/ui'
import MarkdownContent from '../components/MarkdownContent.vue'
import { changelog } from '../content/changelog.js'
</script>

<template>
  <section class="changelog">
    <ui-heading :level="1">Changelog</ui-heading>
    <ui-text class="changelog-description" tone="secondary">
      Release notes for Deansu packages.
    </ui-text>

    <article v-for="release in changelog" :key="release.version" class="release">
      <ui-heading :level="2" class="release-version">v{{ release.version }}</ui-heading>

      <div class="release-entries">
        <section
          v-for="entry in release.entries"
          :key="`${entry.category}:${entry.source}`"
          class="release-entry"
        >
          <ui-heading :level="3">{{ entry.category }}</ui-heading>

          <markdown-content :source="entry.source" />

          <ui-text class="affected-packages-label" variant="label" tone="muted">
            Affected packages
          </ui-text>

          <ul class="affected-packages">
            <li v-for="packageName in entry.packages" :key="packageName">
              <ui-badge monospace>{{ packageName }}</ui-badge>
            </li>
          </ul>
        </section>
      </div>
    </article>

    <ui-text v-if="!changelog.length">No release notes are available.</ui-text>
  </section>
</template>

<style scoped>
.changelog-description {
  margin-bottom: var(--deansu-space-40);
}

.release {
  display: grid;
  grid-template-columns: minmax(0, 10rem) minmax(0, 1fr);
  gap: var(--deansu-space-32);
  padding-block: var(--deansu-space-40);
  border-top: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
}

.release-version {
  color: var(--deansu-color-primary-text);
  overflow-wrap: anywhere;
}

.release-entries {
  min-width: 0;
  max-width: var(--deansu-layout-reading-width);
}

.release-entry + .release-entry {
  margin-top: var(--deansu-space-40);
}

.affected-packages-label {
  margin: var(--deansu-space-24) 0 var(--deansu-space-8);
}

.affected-packages {
  display: flex;
  flex-wrap: wrap;
  gap: var(--deansu-space-8);
  margin: 0;
  padding: 0;
  list-style: none;
}

@media (max-width: 48rem) {
  .release {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--deansu-space-16);
  }
}
</style>
