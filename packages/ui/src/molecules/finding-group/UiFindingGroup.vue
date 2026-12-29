<script setup lang="ts">
import { useModel } from 'vue'
import UiCollapsible from '../collapsible/UiCollapsible.vue'
import type { UiFindingGroupProps } from './types.js'

const props = withDefaults(defineProps<UiFindingGroupProps>(), {
  open: false,
  monospace: true,
})

defineEmits<{
  'update:open': [value: boolean]
}>()

const expanded = useModel(props, 'open')

defineSlots<{
  default: () => unknown
}>()
</script>

<template>
  <ui-collapsible
    v-model:open="expanded"
    class="ui-finding-group"
    :summary="label"
    variant="compact"
  >
    <template #summary>
      <span
        class="ui-finding-group__label"
        :class="{ 'ui-finding-group__label--monospace': monospace }"
      >
        {{ label }}
      </span>
    </template>

    <template v-if="summary" #meta>
      {{ summary }}
    </template>

    <div class="ui-finding-group__content">
      <slot />
    </div>
  </ui-collapsible>
</template>

<style scoped>
@layer deansu.components {
  .ui-finding-group {
    min-width: 0;
  }

  .ui-finding-group__label {
    color: var(--deansu-color-text);
    overflow-wrap: anywhere;
  }

  .ui-finding-group__label--monospace {
    color: var(--deansu-color-primary-text);
    font-family: var(--deansu-font-family-code);
    font-size: var(--deansu-font-size-code);
  }

  .ui-finding-group__content {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--deansu-space-12);
    min-width: 0;
    padding: var(--deansu-space-8);
    border-radius: var(--deansu-radius-sm);
    background-color: var(--deansu-color-surface-recessed);
    overflow-wrap: anywhere;
  }
}
</style>
