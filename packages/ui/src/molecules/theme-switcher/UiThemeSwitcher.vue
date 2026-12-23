<script setup lang="ts">
import UiSegmentedControl from '../segmented-control/UiSegmentedControl.vue'
import type { UiSegmentedControlOption } from '../segmented-control/types.js'
import type { UiThemePreference, UiThemeSwitcherProps } from './types.js'

withDefaults(defineProps<UiThemeSwitcherProps>(), {
  label: 'Theme',
  iconOnly: true,
  disabled: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: UiThemePreference]
}>()

const options: readonly UiSegmentedControlOption<UiThemePreference>[] = [
  {
    value: 'light',
    label: 'Light',
    icon: 'sun',
  },
  {
    value: 'system',
    label: 'System',
    icon: 'monitor',
  },
  {
    value: 'dark',
    label: 'Dark',
    icon: 'moon',
  },
]
</script>

<template>
  <ui-segmented-control
    :model-value="modelValue"
    :options="options"
    :label="label"
    :icon-only="iconOnly"
    :disabled="disabled"
    @update:model-value="emit('update:modelValue', $event)"
  />
</template>
