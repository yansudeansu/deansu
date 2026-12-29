<script setup lang="ts">
import UiHeading from '../../atoms/heading/UiHeading.vue'
import type { UiPanelHeaderProps } from './types.js'

defineProps<UiPanelHeaderProps>()

defineSlots<{
  actions?: () => unknown
}>()
</script>

<template>
  <div class="ui-panel-header">
    <ui-heading :level="level" class="ui-panel-header__heading">
      {{ heading }}
    </ui-heading>

    <div v-if="$slots.actions" class="ui-panel-header__actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-panel-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    box-sizing: border-box;
    min-width: 0;
    min-height: var(--deansu-control-height-lg);
    gap: var(--deansu-space-8);
    padding-block: var(--deansu-space-4);
    padding-inline: var(--deansu-space-12);
    border-bottom: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
    background-color: var(--deansu-color-surface);
  }

  .ui-panel-header > .ui-panel-header__heading {
    min-width: 0;
    margin: 0;
    color: var(--deansu-color-text);
    font-size: var(--deansu-font-size-label);
    font-weight: var(--deansu-font-weight-semibold);
    line-height: var(--deansu-line-height-compact);
    letter-spacing: normal;
    overflow-wrap: anywhere;
  }

  .ui-panel-header__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--deansu-space-2);
  }
}
</style>
