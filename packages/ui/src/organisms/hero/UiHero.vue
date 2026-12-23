<script setup lang="ts">
import { useId } from 'vue'
import UiHeading from '../../atoms/heading/UiHeading.vue'
import UiText from '../../atoms/text/UiText.vue'
import type { UiHeroProps } from './types.js'

defineProps<UiHeroProps>()

defineSlots<{
  description?: () => unknown
  actions?: () => unknown
  preview?: () => unknown
}>()

const headingId = useId()
</script>

<template>
  <section
    class="ui-hero"
    :class="{ 'ui-hero--with-preview': $slots.preview }"
    :aria-labelledby="headingId"
  >
    <div class="ui-hero__content">
      <ui-heading :id="headingId" :level="1" variant="display">{{ title }}</ui-heading>

      <ui-text v-if="description || $slots.description" variant="lead" tone="secondary">
        <slot name="description">{{ description }}</slot>
      </ui-text>

      <div v-if="$slots.actions" class="ui-hero__actions">
        <slot name="actions" />
      </div>
    </div>

    <div v-if="$slots.preview" class="ui-hero__preview">
      <slot name="preview" />
    </div>
  </section>
</template>

<style scoped>
@layer deansu.components {
  .ui-hero {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-items: center;
    gap: var(--deansu-space-48);
    padding-block: var(--deansu-space-32);
  }

  .ui-hero--with-preview {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }

  .ui-hero__content {
    max-width: var(--deansu-layout-reading-width);
  }

  .ui-hero__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--deansu-space-12);
    margin-top: var(--deansu-space-32);
  }

  .ui-hero__preview {
    min-width: 0;
  }

  @media (max-width: 56rem) {
    .ui-hero {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--deansu-space-32);
      padding-block: 0;
    }
  }
}
</style>
