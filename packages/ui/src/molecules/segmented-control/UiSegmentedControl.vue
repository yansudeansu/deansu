<script setup lang="ts" generic="T extends string">
import { computed, useId } from 'vue'
import UiIcon from '../../atoms/icon/UiIcon.vue'
import UiTooltip from '../../atoms/tooltip/UiTooltip.vue'
import type { UiSegmentedControlProps } from './types.js'

const props = withDefaults(defineProps<UiSegmentedControlProps<T>>(), {
  iconOnly: false,
  disabled: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: T]
}>()

const groupName = useId()

const selection = computed({
  get: () => props.modelValue,
  set: (value: T) => emit('update:modelValue', value),
})
</script>

<template>
  <fieldset class="ui-segmented-control" :disabled="disabled">
    <legend class="ui-segmented-control__visually-hidden">
      {{ label }}
    </legend>

    <div class="ui-segmented-control__options">
      <ui-tooltip
        v-for="option in options"
        :key="option.value"
        :text="option.label"
        :disabled="!iconOnly || !option.icon"
        decorative
      >
        <label class="ui-segmented-control__option">
          <input
            v-model="selection"
            class="ui-segmented-control__input ui-segmented-control__visually-hidden"
            type="radio"
            :name="groupName"
            :value="option.value"
          />

          <span class="ui-segmented-control__content">
            <ui-icon v-if="option.icon" :name="option.icon" size="sm" />

            <span
              :class="{
                'ui-segmented-control__visually-hidden': iconOnly && option.icon,
              }"
            >
              {{ option.label }}
            </span>
          </span>
        </label>
      </ui-tooltip>
    </div>
  </fieldset>
</template>

<style scoped>
@layer deansu.components {
  .ui-segmented-control {
    display: inline-block;
    min-width: 0;
    max-width: 100%;
    margin: 0;
    padding: 0;
    border: 0;
  }

  .ui-segmented-control__options {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--deansu-space-2);
    padding: var(--deansu-space-4);
    border: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
    border-radius: var(--deansu-radius-lg);
    background-color: var(--deansu-color-background);
  }

  .ui-segmented-control__option {
    display: inline-flex;
  }

  .ui-segmented-control__content {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--deansu-space-6);
    min-width: var(--deansu-control-height-sm);
    min-height: var(--deansu-control-height-sm);
    padding-inline: var(--deansu-space-8);
    border-radius: var(--deansu-radius-md);
    color: var(--deansu-color-text-secondary);
    font-family: var(--deansu-font-family-body);
    font-size: var(--deansu-font-size-label);
    font-weight: var(--deansu-font-weight-medium);
    line-height: var(--deansu-line-height-compact);
    cursor: pointer;
    transition: background-color var(--deansu-duration-fast) var(--deansu-easing-standard);
  }

  .ui-segmented-control__input:enabled:not(:checked) + .ui-segmented-control__content:hover {
    background-color: var(--deansu-color-surface-hover);
  }

  .ui-segmented-control__input:checked + .ui-segmented-control__content {
    background-color: var(--deansu-color-surface-active);
    color: var(--deansu-color-text);
  }

  .ui-segmented-control__input:enabled:checked + .ui-segmented-control__content .ui-icon {
    color: var(--deansu-color-primary-text);
  }

  .ui-segmented-control__input:focus-visible + .ui-segmented-control__content {
    outline: var(--deansu-focus-outline-width) solid var(--deansu-color-focus);
    outline-offset: var(--deansu-focus-outline-offset);
  }

  .ui-segmented-control:disabled .ui-segmented-control__content {
    color: var(--deansu-color-disabled-text);
    cursor: not-allowed;
  }

  .ui-segmented-control__visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    border: 0;
    clip-path: inset(50%);
    white-space: nowrap;
  }
}
</style>
