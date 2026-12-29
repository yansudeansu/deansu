<script setup lang="ts">
import UiButton from '../button/UiButton.vue'
import UiIcon from '../icon/UiIcon.vue'
import UiTooltip from '../tooltip/UiTooltip.vue'
import type { UiIconButtonProps } from './types.js'

defineOptions({
  inheritAttrs: false,
})

withDefaults(defineProps<UiIconButtonProps>(), {
  variant: 'ghost',
  size: 'md',
  type: 'button',
  disabled: false,
  tooltipPlacement: 'bottom',
  tooltipAlignment: 'center',
})

const emit = defineEmits<{
  click: [event: MouseEvent]
}>()
</script>

<template>
  <ui-tooltip :text="label" :placement="tooltipPlacement" :alignment="tooltipAlignment" decorative>
    <ui-button
      v-bind="$attrs"
      :variant="variant"
      :size="size"
      :type="type"
      :disabled="disabled"
      :aria-label="label"
      icon-only
      @click="emit('click', $event)"
    >
      <ui-icon :name="icon" :size="size" />
    </ui-button>
  </ui-tooltip>
</template>
