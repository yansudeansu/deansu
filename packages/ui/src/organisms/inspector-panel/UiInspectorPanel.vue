<script setup lang="ts" generic="T extends string">
import { nextTick, useTemplateRef, watch } from 'vue'
import UiText from '../../atoms/text/UiText.vue'
import UiPanelHeader from '../../molecules/panel-header/UiPanelHeader.vue'
import UiSegmentedControl from '../../molecules/segmented-control/UiSegmentedControl.vue'
import type { UiInspectorPanelProps } from './types.js'

const props = defineProps<UiInspectorPanelProps<T>>()

const emit = defineEmits<{
  'update:modelValue': [value: T]
}>()

defineSlots<{
  actions?: () => unknown
  default?: (props: { view: T }) => unknown
}>()

const navigation = useTemplateRef<HTMLDivElement>('navigation')
const content = useTemplateRef<HTMLDivElement>('content')

watch(
  () => props.busy,
  async (busy) => {
    if (!busy) {
      return
    }

    const previousFocus = document.activeElement
    const element = content.value

    if (!(previousFocus instanceof HTMLElement) || !element?.contains(previousFocus)) {
      return
    }

    await nextTick()

    if (
      !element.isConnected ||
      content.value !== element ||
      previousFocus.isConnected ||
      document.activeElement !== document.body
    ) {
      return
    }

    navigation.value
      ?.querySelector<HTMLInputElement>('input[type="radio"]:checked:not(:disabled)')
      ?.focus({ preventScroll: true })
  },
)
</script>

<template>
  <div class="ui-inspector-panel">
    <ui-panel-header :heading="heading" :level="level">
      <template v-if="$slots.actions" #actions>
        <slot name="actions" />
      </template>
    </ui-panel-header>

    <div ref="navigation" class="ui-inspector-panel__navigation">
      <ui-segmented-control
        :model-value="modelValue"
        :options="options"
        :label="label"
        @update:model-value="emit('update:modelValue', $event)"
      />

      <ui-text class="ui-inspector-panel__status" variant="caption" tone="secondary" role="status">
        {{ status }}
      </ui-text>
    </div>

    <div ref="content" class="ui-inspector-panel__content" :aria-busy="busy ?? false">
      <slot :view="modelValue" />
    </div>
  </div>
</template>

<style scoped>
@layer deansu.components {
  .ui-inspector-panel {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    height: 100%;
    overflow: hidden;
  }

  .ui-inspector-panel__navigation {
    display: flex;
    flex-shrink: 0;
    flex-direction: column;
    align-items: flex-start;
    min-width: 0;
    gap: var(--deansu-space-8);
    padding: var(--deansu-space-12);
    border-bottom: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  }

  .ui-inspector-panel__status {
    overflow-wrap: anywhere;
  }

  .ui-inspector-panel__status:empty {
    margin: 0;
  }

  .ui-inspector-panel__content {
    flex: 1;
    min-width: 0;
    min-height: 0;
    padding: var(--deansu-space-12);
    overflow: auto;
  }
}
</style>
