<script setup lang="ts">
import UiHeading from '../../atoms/heading/UiHeading.vue'
import type { UiWorkspaceToolbarProps } from './types.js'

defineProps<UiWorkspaceToolbarProps>()

defineSlots<{
  actions?: () => unknown
}>()
</script>

<template>
  <div class="ui-workspace-toolbar">
    <ui-heading :level="level" class="ui-workspace-toolbar__heading">
      {{ heading }}
    </ui-heading>

    <div v-if="$slots.actions" class="ui-workspace-toolbar__actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-workspace-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    min-width: 0;
    gap: var(--deansu-space-12);
    padding: var(--deansu-space-8) var(--deansu-space-12);
    background-color: var(--deansu-color-surface);
  }

  .ui-workspace-toolbar > .ui-workspace-toolbar__heading {
    margin: 0;
    font-size: var(--deansu-font-size-h6);
    font-weight: var(--deansu-font-weight-semibold);
    line-height: var(--deansu-line-height-compact);
    letter-spacing: normal;
    overflow-wrap: anywhere;
  }

  .ui-workspace-toolbar__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--deansu-space-8);
  }
}
</style>
