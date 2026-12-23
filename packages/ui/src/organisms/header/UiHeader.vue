<script setup lang="ts">
import UiLink from '../../atoms/link/UiLink.vue'
import type { UiHeaderLink, UiHeaderProps } from './types.js'

withDefaults(defineProps<UiHeaderProps>(), {
  links: () => [],
  navigationLabel: 'Primary navigation',
})

defineSlots<{
  logo?: () => unknown
  search?: () => unknown
  link?: (props: { readonly link: UiHeaderLink }) => unknown
  actions?: () => unknown
}>()
</script>

<template>
  <header class="ui-header">
    <div class="ui-header__container">
      <nav class="ui-header__navigation" :aria-label="navigationLabel">
        <div v-if="$slots.logo" class="ui-header__logo">
          <slot name="logo" />
        </div>

        <div v-if="$slots.search" class="ui-header__search" role="search">
          <slot name="search" />
        </div>

        <ul v-if="links.length" class="ui-header__links">
          <li v-for="link in links" :key="link.href">
            <slot name="link" :link="link">
              <ui-link :href="link.href">{{ link.label }}</ui-link>
            </slot>
          </li>
        </ul>
      </nav>

      <div v-if="$slots.actions" class="ui-header__actions">
        <slot name="actions" />
      </div>
    </div>
  </header>
</template>

<style scoped>
@layer deansu.components {
  .ui-header {
    background-color: var(--deansu-color-background);
    border-bottom: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  }

  .ui-header__container {
    box-sizing: border-box;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--deansu-space-24);
    width: 100%;
    max-width: var(--deansu-layout-content-width);
    min-height: var(--deansu-size-64);
    margin-inline: auto;
    padding-block: var(--deansu-space-12);
    padding-inline: clamp(var(--deansu-layout-gutter), 4vw, var(--deansu-space-48));
  }

  .ui-header__navigation {
    display: flex;
    flex: 1 1 auto;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--deansu-space-24);
    min-width: 0;
  }

  .ui-header__logo :deep(a) {
    display: inline-flex;
    align-items: center;
    min-height: var(--deansu-control-height-md);
    color: var(--deansu-color-text);
    text-decoration: none;
  }

  .ui-header__logo :deep(a:hover) {
    color: var(--deansu-color-primary-text);
  }

  .ui-header__search {
    position: relative;
    flex: 0 0 auto;
    margin-inline-end: auto;
  }

  .ui-header__links {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--deansu-space-24);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .ui-header__links :deep(a) {
    display: inline-flex;
    align-items: center;
    min-height: var(--deansu-control-height-md);
    color: var(--deansu-color-text-secondary);
    font-size: var(--deansu-font-size-body);
    font-weight: var(--deansu-font-weight-medium);
    text-decoration: none;
  }

  .ui-header__links :deep(a:hover),
  .ui-header__links :deep(a[aria-current='page']),
  .ui-header__links :deep(a[aria-current='location']) {
    color: var(--deansu-color-primary-text);
  }

  .ui-header__links :deep(a[aria-current='page']),
  .ui-header__links :deep(a[aria-current='location']) {
    text-decoration: underline;
    text-underline-offset: var(--deansu-space-4);
  }

  .ui-header__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--deansu-space-24);
  }

  @media (min-width: 48rem) {
    .ui-header__logo + .ui-header__search::before {
      position: absolute;
      inset-block-start: 50%;
      inset-inline-start: calc(-1 * var(--deansu-space-12));
      width: var(--deansu-border-width-thin);
      height: var(--deansu-size-24);
      background-color: var(--deansu-color-border);
      transform: translateY(-50%);
      pointer-events: none;
      content: '';
    }
  }
}
</style>
