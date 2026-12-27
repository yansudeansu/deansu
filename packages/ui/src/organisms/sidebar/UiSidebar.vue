<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import UiLink from '../../atoms/link/UiLink.vue'
import UiText from '../../atoms/text/UiText.vue'
import UiCollapsible from '../../molecules/collapsible/UiCollapsible.vue'
import type { UiSidebarLink, UiSidebarProps } from './types.js'

const props = withDefaults(defineProps<UiSidebarProps>(), {
  navigationLabel: 'Sidebar navigation',
})

defineSlots<{
  link?: (props: { readonly link: UiSidebarLink; readonly current: boolean }) => unknown
}>()

const expanded = reactive(new Set<string>())

const navigationGroups = computed(() =>
  props.groups.map((group) => {
    const direct = group.collapsible === true && group.links.length === 1
    const collapsible = group.collapsible === true && group.links.length > 1

    return {
      label: group.label,
      direct,
      collapsible,
      links: direct ? group.links.map((link) => ({ ...link, label: group.label })) : group.links,
    }
  }),
)

const compact = computed(() =>
  navigationGroups.value.some((group) => group.direct || group.collapsible),
)

watch(
  [navigationGroups, () => props.currentHref],
  ([groups, currentHref]) => {
    const labels = new Set(groups.filter((group) => group.collapsible).map((group) => group.label))

    for (const label of expanded) {
      if (!labels.has(label)) {
        expanded.delete(label)
      }
    }

    for (const group of groups) {
      if (group.collapsible && group.links.some((link) => link.href === currentHref)) {
        expanded.add(group.label)
      }
    }
  },
  { immediate: true },
)

function setExpanded(label: string, open: boolean): void {
  if (open) {
    expanded.add(label)
  } else {
    expanded.delete(label)
  }
}
</script>

<template>
  <nav class="ui-sidebar" :class="{ 'ui-sidebar--compact': compact }" :aria-label="navigationLabel">
    <component
      :is="group.collapsible ? UiCollapsible : 'div'"
      v-for="group in navigationGroups"
      :key="group.label"
      class="ui-sidebar__group"
      :class="{ 'ui-sidebar__group--direct': group.direct }"
      v-bind="
        group.collapsible
          ? {
              summary: group.label,
              variant: 'compact',
              indicatorPosition: 'end',
              open: expanded.has(group.label),
              'onUpdate:open': (open: boolean) => setExpanded(group.label, open),
            }
          : {}
      "
    >
      <ui-text
        v-if="!group.collapsible && !group.direct"
        variant="label"
        class="ui-sidebar__group-label"
      >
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
    </component>
  </nav>
</template>

<style scoped>
@layer deansu.components {
  .ui-sidebar {
    display: grid;
    gap: var(--deansu-space-24);
    min-width: 0;
  }

  .ui-sidebar--compact {
    gap: var(--deansu-space-2);
  }

  .ui-sidebar__group {
    min-width: 0;
  }

  .ui-sidebar__group:not(.ui-collapsible) {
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

  .ui-sidebar__group--direct .ui-sidebar__links :deep(a) {
    color: var(--deansu-color-text);
    font-weight: var(--deansu-font-weight-semibold);
  }

  .ui-sidebar__links :deep(a:focus-visible) {
    outline: var(--deansu-focus-outline-width) solid var(--deansu-color-focus);
    outline-offset: calc(-1 * var(--deansu-focus-outline-width));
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
