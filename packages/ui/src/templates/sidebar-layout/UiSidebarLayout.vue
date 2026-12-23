<script setup lang="ts">
defineSlots<{
  sidebar: () => unknown
  default: () => unknown
}>()
</script>

<template>
  <div class="ui-sidebar-layout">
    <div class="ui-sidebar-layout__sidebar">
      <div class="ui-sidebar-layout__sidebar-content">
        <slot name="sidebar" />
      </div>
    </div>

    <div class="ui-sidebar-layout__content">
      <slot />
    </div>
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-sidebar-layout {
    display: grid;
    grid-template-columns: minmax(0, 15rem) minmax(0, 1fr);
    gap: var(--deansu-space-48);
  }

  .ui-sidebar-layout__sidebar {
    min-width: 0;
    padding-inline-end: var(--deansu-space-24);
    border-inline-end: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  }

  .ui-sidebar-layout__sidebar-content {
    position: sticky;
    top: var(--deansu-space-24);
    max-height: calc(100vh - var(--deansu-space-48));
    max-height: calc(100dvh - var(--deansu-space-48));
    padding: var(--deansu-space-4);
    overflow-y: auto;
  }

  .ui-sidebar-layout__content {
    min-width: 0;
  }

  @media (max-width: 48rem) {
    .ui-sidebar-layout {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--deansu-space-32);
    }

    .ui-sidebar-layout__sidebar {
      padding-inline-end: 0;
      padding-bottom: var(--deansu-space-24);
      border-inline-end: 0;
      border-bottom: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
    }

    .ui-sidebar-layout__sidebar-content {
      position: static;
      max-height: none;
      padding: 0;
      overflow: visible;
    }
  }
}
</style>
