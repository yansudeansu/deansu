<script setup lang="ts">
import type { UiPageLayoutProps } from './types.js'

withDefaults(defineProps<UiPageLayoutProps>(), {
  mainId: 'main-content',
  contentWidth: 'default',
})

defineSlots<{
  header?: () => unknown
  default: () => unknown
  footer?: () => unknown
}>()
</script>

<template>
  <div class="ui-page-layout">
    <slot name="header" />

    <main
      :id="mainId"
      class="ui-page-layout__main"
      :class="{ 'ui-page-layout__main--wide': contentWidth === 'wide' }"
    >
      <slot />
    </main>

    <slot name="footer" />
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-page-layout {
    display: flex;
    flex-direction: column;
    min-height: 100vh;
    min-height: 100dvh;
  }

  .ui-page-layout__main {
    box-sizing: border-box;
    flex: 1 0 auto;
    width: 100%;
    max-width: var(--deansu-layout-content-width);
    margin-inline: auto;
    padding-block: var(--deansu-layout-section-gap);
    padding-inline: clamp(var(--deansu-layout-gutter), 4vw, var(--deansu-space-48));
  }
  .ui-page-layout__main--wide {
    max-width: none;
  }
}
</style>
