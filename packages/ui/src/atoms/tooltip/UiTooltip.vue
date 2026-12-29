<script setup lang="ts">
import { onBeforeUnmount, ref, useId, watch } from 'vue'
import type { UiTooltipProps } from './types.js'

const props = withDefaults(defineProps<UiTooltipProps>(), {
  placement: 'top',
  alignment: 'center',
  openDelay: 400,
  disabled: false,
  decorative: false,
})

defineSlots<{
  default: (props: { readonly descriptionId: string | undefined }) => unknown
}>()

const tooltipId = useId()
const isHovered = ref(false)
const isFocused = ref(false)
const isOpen = ref(false)

let dismissed = false
let openingTimer: ReturnType<typeof setTimeout> | undefined

function cancelOpening(): void {
  if (openingTimer !== undefined) {
    clearTimeout(openingTimer)
    openingTimer = undefined
  }
}

function updateVisibility(): void {
  cancelOpening()

  if (!isHovered.value && !isFocused.value) {
    dismissed = false
  }

  if (props.disabled || dismissed || (!isHovered.value && !isFocused.value)) {
    isOpen.value = false
    window.removeEventListener('keydown', handleEscape)
    return
  }

  window.addEventListener('keydown', handleEscape)

  if (isOpen.value) {
    return
  }

  if (isFocused.value || props.openDelay <= 0) {
    isOpen.value = true
    return
  }

  openingTimer = setTimeout(() => {
    openingTimer = undefined
    isOpen.value = true
  }, props.openDelay)
}

function handleEscape(event: KeyboardEvent): void {
  if (event.key !== 'Escape') {
    return
  }

  dismissed = true
  updateVisibility()
}

function handlePointerEnter(event: PointerEvent): void {
  if (event.pointerType !== 'touch') {
    dismissed = false
    isHovered.value = true
    updateVisibility()
  }
}

function handlePointerLeave(): void {
  isHovered.value = false
}

function handleFocusIn(event: FocusEvent): void {
  isFocused.value = event.target instanceof HTMLElement && event.target.matches(':focus-visible')
}

function handleActivation(event: MouseEvent): void {
  if (event.type === 'pointerdown') {
    isFocused.value = false
  }

  dismissed = true
  updateVisibility()
}

function handleFocusOut(event: FocusEvent): void {
  if (
    event.currentTarget instanceof HTMLElement &&
    event.relatedTarget instanceof Node &&
    event.currentTarget.contains(event.relatedTarget)
  ) {
    return
  }

  isFocused.value = false
}

watch([isHovered, isFocused, () => props.disabled, () => props.openDelay], updateVisibility, {
  flush: 'sync',
})

onBeforeUnmount(() => {
  cancelOpening()
  window.removeEventListener('keydown', handleEscape)
})
</script>

<template>
  <span
    class="ui-tooltip"
    :class="[`ui-tooltip--${placement}`, { 'ui-tooltip--open': isOpen }]"
    @pointerenter="handlePointerEnter"
    @pointerleave="handlePointerLeave"
    @pointerdown.capture="handleActivation"
    @click="handleActivation"
    @focusin="handleFocusIn"
    @focusout="handleFocusOut"
  >
    <slot :description-id="disabled || decorative ? undefined : tooltipId" />

    <span
      v-show="isOpen"
      :id="tooltipId"
      role="tooltip"
      :aria-hidden="decorative ? true : undefined"
      class="ui-tooltip__popup"
      :class="[`ui-tooltip__popup--${placement}`, `ui-tooltip__popup--${alignment}`]"
    >
      <span class="ui-tooltip__content">{{ text }}</span>
    </span>
  </span>
</template>

<style scoped>
@layer deansu.components {
  .ui-tooltip {
    position: relative;
    display: inline-flex;
    min-width: 0;
  }

  .ui-tooltip__popup {
    position: absolute;
    z-index: 1;
    display: block;
    inline-size: max-content;
    max-inline-size: min(18rem, calc(100vw - 2 * var(--deansu-layout-gutter)));
  }

  .ui-tooltip__popup--top {
    inset-block-end: 100%;
    padding-block-end: var(--deansu-space-8);
  }

  .ui-tooltip__popup--bottom {
    inset-block-start: 100%;
    padding-block-start: var(--deansu-space-8);
  }

  .ui-tooltip__popup--top.ui-tooltip__popup--center,
  .ui-tooltip__popup--bottom.ui-tooltip__popup--center {
    left: 50%;
    transform: translateX(-50%);
  }

  .ui-tooltip__popup--top.ui-tooltip__popup--start,
  .ui-tooltip__popup--bottom.ui-tooltip__popup--start {
    left: 0;
    right: auto;
  }

  .ui-tooltip__popup--top.ui-tooltip__popup--end,
  .ui-tooltip__popup--bottom.ui-tooltip__popup--end {
    left: 100%;
    right: auto;
    transform: translateX(-100%);
  }

  .ui-tooltip__popup--left {
    right: 100%;
    padding-right: var(--deansu-space-8);
  }

  .ui-tooltip__popup--right {
    left: 100%;
    padding-left: var(--deansu-space-8);
  }

  .ui-tooltip__popup--left.ui-tooltip__popup--center,
  .ui-tooltip__popup--right.ui-tooltip__popup--center {
    top: 50%;
    transform: translateY(-50%);
  }

  .ui-tooltip__popup--left.ui-tooltip__popup--start,
  .ui-tooltip__popup--right.ui-tooltip__popup--start {
    inset-block-start: 0;
  }

  .ui-tooltip__popup--left.ui-tooltip__popup--end,
  .ui-tooltip__popup--right.ui-tooltip__popup--end {
    inset-block-end: 0;
  }

  .ui-tooltip__content {
    position: relative;
    display: block;
    padding: var(--deansu-space-4) var(--deansu-space-8);
    border: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
    border-radius: var(--deansu-radius-md);
    background-color: var(--deansu-color-surface-elevated);
    color: var(--deansu-color-text);
    font-family: var(--deansu-font-family-body);
    font-size: var(--deansu-font-size-label);
    line-height: var(--deansu-line-height-normal);
    text-align: center;
    overflow-wrap: anywhere;
  }

  .ui-tooltip--open::after {
    box-sizing: border-box;
    position: absolute;
    z-index: 2;
    width: var(--deansu-space-8);
    height: var(--deansu-space-8);
    border: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
    background-color: var(--deansu-color-surface-elevated);
    pointer-events: none;
    content: '';
  }

  .ui-tooltip--top::after {
    bottom: calc(100% + var(--deansu-space-4));
    left: 50%;
    transform: translateX(-50%) rotate(45deg);
    border-top: 0;
    border-left: 0;
  }

  .ui-tooltip--bottom::after {
    top: calc(100% + var(--deansu-space-4));
    left: 50%;
    transform: translateX(-50%) rotate(45deg);
    border-right: 0;
    border-bottom: 0;
  }

  .ui-tooltip--left::after {
    right: calc(100% + var(--deansu-space-4));
    top: 50%;
    transform: translateY(-50%) rotate(45deg);
    border-bottom: 0;
    border-left: 0;
  }

  .ui-tooltip--right::after {
    left: calc(100% + var(--deansu-space-4));
    top: 50%;
    transform: translateY(-50%) rotate(45deg);
    border-top: 0;
    border-right: 0;
  }
}
</style>
