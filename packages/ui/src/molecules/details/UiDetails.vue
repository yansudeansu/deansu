<script setup lang="ts">
import { useModel } from 'vue'
import UiCollapsible from '../collapsible/UiCollapsible.vue'
import type { UiDetailsProps } from './types.js'

const props = withDefaults(defineProps<UiDetailsProps>(), {
  summary: 'Details',
  open: false,
})

defineEmits<{
  'update:open': [value: boolean]
}>()

const expanded = useModel(props, 'open')

defineSlots<{
  summary?: () => unknown
  meta?: () => unknown
  default: () => unknown
}>()
</script>

<template>
  <ui-collapsible
    v-model:open="expanded"
    class="ui-details"
    :summary="summary"
    v-bind="name === undefined ? {} : { name }"
  >
    <template v-if="$slots.summary" #summary>
      <slot name="summary" />
    </template>

    <template v-if="$slots.meta" #meta>
      <slot name="meta" />
    </template>

    <slot />
  </ui-collapsible>
</template>
