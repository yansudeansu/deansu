<script setup lang="ts">
import UiIcon from '../icon/UiIcon.vue'
import UiTooltip from '../tooltip/UiTooltip.vue'
import type { UiIconName } from '../icon/types.js'
import type { UiSeverity, UiSeverityIndicatorProps } from './types.js'

withDefaults(defineProps<UiSeverityIndicatorProps>(), {
  variant: 'label',
  count: 0,
  decorative: false,
})

const icons: Record<UiSeverity, UiIconName> = {
  error: 'circle-x',
  warning: 'alert-triangle',
  info: 'info',
  hint: 'lightbulb',
}
</script>

<template>
  <span
    v-if="variant === 'label'"
    class="ui-severity-indicator"
    :class="`ui-severity-indicator--${severity}`"
    :aria-hidden="decorative ? true : undefined"
  >
    <ui-icon :name="icons[severity]" size="sm" />
    <span>{{ label }}</span>
  </span>

  <span
    v-else-if="decorative"
    class="ui-severity-indicator ui-severity-indicator--compact"
    :class="`ui-severity-indicator--${severity}`"
    aria-hidden="true"
  >
    <ui-icon :name="icons[severity]" size="sm" />
    <span v-if="variant === 'count'">{{ count }}</span>
  </span>

  <ui-tooltip v-else :text="label" decorative>
    <span
      class="ui-severity-indicator ui-severity-indicator--compact"
      :class="`ui-severity-indicator--${severity}`"
      role="img"
      :aria-label="label"
      tabindex="0"
    >
      <ui-icon :name="icons[severity]" size="sm" />
      <span v-if="variant === 'count'" aria-hidden="true">{{ count }}</span>
    </span>
  </ui-tooltip>
</template>

<style scoped>
@layer deansu.components {
  .ui-severity-indicator {
    display: inline-flex;
    align-items: center;
    gap: var(--deansu-space-6);
    font-family: var(--deansu-font-family-body);
    font-size: var(--deansu-font-size-label);
    font-weight: var(--deansu-font-weight-medium);
    line-height: var(--deansu-line-height-compact);
  }

  .ui-severity-indicator--error {
    color: var(--deansu-color-error);
  }

  .ui-severity-indicator--warning {
    color: var(--deansu-color-warning);
  }

  .ui-severity-indicator--info {
    color: var(--deansu-color-info);
  }

  .ui-severity-indicator--hint {
    color: var(--deansu-color-text-secondary);
  }
}
</style>
