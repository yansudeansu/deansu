<script setup lang="ts">
import {
  UiBadge,
  UiHeadingAnchor,
  UiLink,
  UiSidebar,
  UiSidebarLayout,
  UiText,
  type UiSidebarGroup,
} from '@deansu/ui'
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import MarkdownContent from '../components/MarkdownContent.vue'
import { changelog } from '../content/changelog.js'
import { createHeadingId } from '../content/markdown-sections.js'

const route = useRoute()

function releaseId(version: string): string {
  return `v${version}`
}

const releases = changelog.map((release) => {
  const id = releaseId(release.version)
  const usedIds = new Set<string>()

  return {
    ...release,
    id,
    entries: release.entries.map((entry) => ({
      ...entry,
      id: createHeadingId(entry.title, usedIds, id + '-'),
    })),
  }
})

const groups: readonly UiSidebarGroup[] = [
  {
    label: 'Releases',
    links: changelog.map((release) => ({
      href: `#${releaseId(release.version)}`,
      label: `${releaseId(release.version)} — ${release.title}`,
    })),
  },
]

const currentHref = computed(() => {
  const release = releases.find(
    ({ id }) => route.hash === '#' + id || route.hash.startsWith('#' + id + '-'),
  )

  return release ? '#' + release.id : groups[0]?.links[0]?.href || ''
})
</script>

<template>
  <ui-sidebar-layout>
    <template #sidebar>
      <ui-sidebar
        v-if="changelog.length"
        :groups="groups"
        :current-href="currentHref"
        navigation-label="Changelog navigation"
      >
        <template #link="{ link, current }">
          <router-link
            v-slot="{ href, navigate }"
            :to="{ hash: link.href, query: route.query }"
            custom
          >
            <ui-link
              :href="href"
              :aria-current="current ? 'location' : undefined"
              @click="navigate"
            >
              {{ link.label }}
            </ui-link>
          </router-link>
        </template>
      </ui-sidebar>
    </template>

    <section class="changelog">
      <router-link
        v-slot="{ href, navigate }"
        :to="{ hash: '#changelog', query: route.query }"
        custom
      >
        <ui-heading-anchor
          id="changelog"
          :level="1"
          :href="href"
          label="Link to Changelog"
          @click="navigate"
        >
          Changelog
        </ui-heading-anchor>
      </router-link>

      <ui-text class="changelog__description" tone="secondary">
        Explore what's new in Deansu.
      </ui-text>

      <article v-for="release in releases" :key="release.id" class="release">
        <router-link
          v-slot="{ href, navigate }"
          :to="{ hash: '#' + release.id, query: route.query }"
          custom
        >
          <ui-heading-anchor
            :id="release.id"
            :level="2"
            :href="href"
            :label="`Link to ${release.id} — ${release.title}`"
            class="release__version"
            @click="navigate"
          >
            {{ release.id }} — {{ release.title }}
          </ui-heading-anchor>
        </router-link>

        <markdown-content
          v-if="release.introduction"
          class="release__introduction"
          :source="release.introduction"
          :heading-id-prefix="release.id + '--intro--'"
          anchors
        />

        <section v-for="entry in release.entries" :key="entry.id" class="release__entry">
          <router-link
            v-slot="{ href, navigate }"
            :to="{ hash: '#' + entry.id, query: route.query }"
            custom
          >
            <ui-heading-anchor
              :id="entry.id"
              :level="3"
              :href="href"
              :label="'Link to ' + entry.title"
              @click="navigate"
            >
              {{ entry.title }}
            </ui-heading-anchor>
          </router-link>

          <markdown-content
            v-if="entry.source"
            :source="entry.source"
            :heading-id-prefix="entry.id + '--'"
            anchors
          />

          <template v-if="entry.packages.length">
            <ui-text class="release__packages-label" variant="label" tone="muted">
              Affected packages
            </ui-text>

            <ul class="release__packages">
              <li v-for="packageName in entry.packages" :key="packageName">
                <ui-badge monospace>{{ packageName }}</ui-badge>
              </li>
            </ul>
          </template>
        </section>
      </article>

      <ui-text v-if="!changelog.length">No release notes are available.</ui-text>
    </section>
  </ui-sidebar-layout>
</template>

<style scoped>
@layer deansu.components {
  .changelog {
    max-width: var(--deansu-layout-reading-width);
    min-width: 0;
  }

  .changelog__description {
    margin-bottom: var(--deansu-space-40);
  }

  .release + .release {
    margin-top: var(--deansu-space-48);
    padding-top: var(--deansu-space-40);
    border-top: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  }

  .release__version {
    margin-bottom: var(--deansu-space-24);
    overflow-wrap: anywhere;
  }

  .release__introduction + .release__entry,
  .release__entry + .release__entry {
    margin-top: var(--deansu-space-40);
  }

  .release__packages-label {
    margin: var(--deansu-space-24) 0 var(--deansu-space-8);
  }

  .release__packages {
    display: flex;
    flex-wrap: wrap;
    gap: var(--deansu-space-8);
    margin: 0;
    padding: 0;
    list-style: none;
  }
}
</style>
