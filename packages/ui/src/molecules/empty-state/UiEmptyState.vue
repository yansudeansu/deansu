<script setup lang="ts">
import UiHeading from '../../atoms/heading/UiHeading.vue'
import UiIcon from '../../atoms/icon/UiIcon.vue'
import UiText from '../../atoms/text/UiText.vue'
import type { UiEmptyStateProps } from './types.js'

defineProps<UiEmptyStateProps>()

defineSlots<{
  actions?: () => unknown
}>()
</script>

<template>
  <div class="ui-empty-state">
    <ui-icon v-if="icon" :name="icon" size="lg" class="ui-empty-state__icon" />

    <ui-heading :level="level" class="ui-empty-state__heading">
      {{ heading }}
    </ui-heading>

    <ui-text
      v-if="description"
      variant="label"
      tone="secondary"
      class="ui-empty-state__description"
    >
      {{ description }}
    </ui-text>

    <div v-if="$slots.actions" class="ui-empty-state__actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    min-width: 0;
    gap: var(--deansu-space-8);
    padding: var(--deansu-space-24);
    text-align: center;
    overflow-wrap: anywhere;
  }

  .ui-empty-state__icon {
    color: var(--deansu-color-text-muted);
  }

  .ui-empty-state > .ui-empty-state__heading {
    margin: 0;
    font-size: var(--deansu-font-size-h6);
    font-weight: var(--deansu-font-weight-semibold);
    line-height: var(--deansu-line-height-compact);
    letter-spacing: normal;
  }

  .ui-empty-state__description {
    max-width: var(--deansu-width-320);
  }

  .ui-empty-state__actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--deansu-space-8);
    margin-block-start: var(--deansu-space-8);
  }
}
</style>
