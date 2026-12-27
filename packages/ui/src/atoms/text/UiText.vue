<script setup lang="ts">
import type { UiTextProps } from './types.js'

withDefaults(defineProps<UiTextProps>(), {
  as: 'p',
  variant: 'body',
  tone: 'default',
})
</script>

<template>
  <component :is="as" class="ui-text" :class="[`ui-text--${variant}`, `ui-text--${tone}`]">
    <slot />
  </component>
</template>

<style scoped>
@layer deansu.components {
  .ui-text {
    margin: 0;
    color: var(--deansu-color-text);
    font-family: var(--deansu-font-family-body);
    font-size: var(--deansu-font-size-body);
    font-weight: var(--deansu-font-weight-normal);
    line-height: var(--deansu-line-height-relaxed);
  }

  .ui-text--lead {
    font-size: var(--deansu-font-size-lead);
  }

  .ui-text--label {
    font-size: var(--deansu-font-size-label);
  }

  .ui-text--caption {
    font-size: var(--deansu-font-size-caption);
  }

  .ui-text--code {
    font-family: var(--deansu-font-family-code);
    font-size: var(--deansu-font-size-code);
  }

  .ui-text--inherit {
    font: inherit;
    color: inherit;
  }

  .ui-text--secondary {
    color: var(--deansu-color-text-secondary);
  }

  .ui-text--muted {
    color: var(--deansu-color-text-muted);
  }
}
</style>
