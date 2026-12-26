<script setup lang="ts">
import { onBeforeUnmount, onMounted, useId, useTemplateRef, watch } from 'vue'
import UiHeading from '../../atoms/heading/UiHeading.vue'
import UiText from '../../atoms/text/UiText.vue'
import type { UiDialogProps } from './types.js'

const props = defineProps<UiDialogProps>()

const emit = defineEmits<{
  'update:open': [value: boolean]
}>()

defineSlots<{
  default?: () => unknown
  actions: () => unknown
}>()

const headingId = useId()
const descriptionId = useId()
const dialog = useTemplateRef<HTMLDialogElement>('dialog')

function syncOpen(): void {
  const element = dialog.value

  if (!element || element.open === props.open) {
    return
  }

  if (props.open) {
    element.showModal()
  } else {
    element.close()
  }
}

function onClose(): void {
  if (props.open && dialog.value && !dialog.value.open) {
    emit('update:open', false)
  }
}

onMounted(syncOpen)

watch(() => props.open, syncOpen, { flush: 'post' })

onBeforeUnmount(() => {
  if (dialog.value?.open) {
    dialog.value.close()
  }
})
</script>

<template>
  <dialog
    ref="dialog"
    class="ui-dialog"
    :aria-labelledby="headingId"
    :aria-describedby="description ? descriptionId : undefined"
    @cancel.prevent="emit('update:open', false)"
    @close="onClose"
  >
    <ui-heading :id="headingId" :level="2" class="ui-dialog-heading">
      {{ heading }}
    </ui-heading>

    <ui-text v-if="description" :id="descriptionId" tone="secondary" class="ui-dialog-description">
      {{ description }}
    </ui-text>

    <slot />

    <div class="ui-dialog-actions">
      <slot name="actions" />
    </div>
  </dialog>
</template>

<style scoped>
@layer deansu.components {
  .ui-dialog {
    box-sizing: border-box;
    width: min(var(--deansu-width-480), calc(100% - var(--deansu-space-32)));
    padding: var(--deansu-space-24);
    border: var(--deansu-border-width-thin) solid var(--deansu-color-border);
    border-radius: var(--deansu-radius-lg);
    background-color: var(--deansu-color-surface);
    color: var(--deansu-color-text);
    font-family: var(--deansu-font-family-body);
  }

  .ui-dialog::backdrop {
    background-color: color-mix(in srgb, var(--deansu-color-black) 50%, transparent);
  }

  .ui-dialog-heading {
    margin: 0;
    overflow-wrap: anywhere;
    font-size: var(--deansu-font-size-h4);
    letter-spacing: normal;
  }

  .ui-dialog-description {
    margin-block: var(--deansu-space-12) var(--deansu-space-24);
  }

  .ui-dialog-actions {
    margin-block-start: var(--deansu-space-24);
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--deansu-space-8);
  }
}
</style>
