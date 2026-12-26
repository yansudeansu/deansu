<script setup lang="ts">
import UiLink from '../../atoms/link/UiLink.vue'
import UiText from '../../atoms/text/UiText.vue'
import type { UiSidebarLink, UiSidebarProps } from './types.js'

withDefaults(defineProps<UiSidebarProps>(), {
  navigationLabel: 'Sidebar navigation',
})

defineSlots<{
  link?: (props: { readonly link: UiSidebarLink; readonly current: boolean }) => unknown
}>()
</script>

<template>
  <nav class="ui-sidebar" :aria-label="navigationLabel">
    <div v-for="group in groups" :key="group.label" class="ui-sidebar__group">
      <ui-text variant="label" class="ui-sidebar__group-label">
        {{ group.label }}
      </ui-text>

      <ul class="ui-sidebar__links">
        <li v-for="link in group.links" :key="link.href">
          <slot name="link" :link="link" :current="link.href === currentHref">
            <ui-link
              :href="link.href"
              :aria-current="link.href === currentHref ? 'page' : undefined"
            >
              {{ link.label }}
            </ui-link>
          </slot>
        </li>
      </ul>
    </div>
  </nav>
</template>

<style scoped>
@layer deansu.components {
  .ui-sidebar {
    display: grid;
    gap: var(--deansu-space-24);
    min-width: 0;
  }

  .ui-sidebar__group {
    display: grid;
    gap: var(--deansu-space-8);
  }

  .ui-sidebar__group-label {
    padding-inline: var(--deansu-space-12);
    color: var(--deansu-color-text);
    font-weight: var(--deansu-font-weight-semibold);
  }

  .ui-sidebar__links {
    display: grid;
    gap: var(--deansu-space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .ui-sidebar__links :deep(a) {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    min-height: var(--deansu-control-height-md);
    padding-block: var(--deansu-space-6);
    padding-inline: var(--deansu-space-12);
    border-radius: var(--deansu-radius-md);
    color: var(--deansu-color-text-secondary);
    font-size: var(--deansu-font-size-label);
    line-height: var(--deansu-line-height-normal);
    text-decoration: none;
    overflow-wrap: anywhere;
    transition:
      background-color var(--deansu-duration-fast) var(--deansu-easing-standard),
      color var(--deansu-duration-fast) var(--deansu-easing-standard);
  }

  .ui-sidebar__links :deep(a:hover) {
    background-color: var(--deansu-color-surface-hover);
    color: var(--deansu-color-text);
  }

  .ui-sidebar__links :deep(a[aria-current='page']),
  .ui-sidebar__links :deep(a[aria-current='location']) {
    background-color: var(--deansu-color-primary-subtle);
    color: var(--deansu-color-primary-text);
    font-weight: var(--deansu-font-weight-medium);
  }
}
</style>
