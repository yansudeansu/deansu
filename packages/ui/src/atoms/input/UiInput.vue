<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import type { UiInputProps } from './types.js'

const props = withDefaults(defineProps<UiInputProps>(), {
  type: 'text',
  disabled: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const input = useTemplateRef<HTMLInputElement>('input')

const value = computed({
  get: () => props.modelValue,
  set: (value: string) => emit('update:modelValue', value),
})

function focus(): void {
  input.value?.focus()
}

defineExpose({ focus })
</script>

<template>
  <input ref="input" v-model="value" class="ui-input" :type="type" :disabled="disabled" />
</template>

<style scoped>
@layer deansu.components {
  .ui-input {
    box-sizing: border-box;
    appearance: none;
    width: 100%;
    min-width: 0;
    min-height: var(--deansu-control-height-md);
    padding-block: var(--deansu-space-8);
    padding-inline-start: var(--ui-input-padding-start, var(--deansu-space-12));
    padding-inline-end: var(--ui-input-padding-end, var(--deansu-space-12));
    border: var(--deansu-border-width-thin) solid var(--deansu-color-border);
    border-radius: var(--deansu-radius-md);
    background-color: var(--deansu-color-surface);
    color: var(--deansu-color-text);
    font-family: var(--deansu-font-family-body);
    font-size: var(--deansu-font-size-body);
    line-height: var(--deansu-line-height-compact);
  }

  .ui-input::placeholder {
    color: var(--deansu-color-text-muted);
    opacity: 1;
  }

  .ui-input:focus-visible {
    border-color: var(--deansu-color-focus);
    outline: var(--deansu-focus-outline-width) solid var(--deansu-color-focus);
    outline-offset: var(--deansu-focus-outline-offset);
  }

  .ui-input:disabled {
    background-color: var(--deansu-color-disabled-background);
    color: var(--deansu-color-disabled-text);
    cursor: not-allowed;
  }
}
</style>
