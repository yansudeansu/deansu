<script setup lang="ts">
defineSlots<{
  default?: () => unknown
  trailing?: () => unknown
}>()
</script>

<template>
  <div class="ui-workspace-status-bar">
    <div v-if="$slots.default" class="ui-workspace-status-bar__items">
      <slot />
    </div>

    <div v-if="$slots.trailing" class="ui-workspace-status-bar__items">
      <slot name="trailing" />
    </div>
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-workspace-status-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    min-width: 0;
    gap: var(--deansu-space-8);
    padding: var(--deansu-space-4) var(--deansu-space-12);
    background-color: var(--deansu-color-surface);
    color: var(--deansu-color-text-secondary);
    font-size: var(--deansu-font-size-caption);
    line-height: var(--deansu-line-height-compact);
  }

  .ui-workspace-status-bar__items {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    min-width: 0;
    gap: var(--deansu-space-12);
    overflow-wrap: anywhere;
  }
}
</style>
