<script setup lang="ts">
import { useId } from 'vue'
import UiHeading from '../../atoms/heading/UiHeading.vue'
import UiText from '../../atoms/text/UiText.vue'
import type { UiFeatureGridProps } from './types.js'

defineProps<UiFeatureGridProps>()

const headingId = useId()
</script>

<template>
  <section class="ui-feature-grid" :aria-labelledby="headingId">
    <ui-heading :id="headingId" :level="2" class="ui-feature-grid__heading">
      {{ title }}
    </ui-heading>

    <ul class="ui-feature-grid__items">
      <li v-for="feature in features" :key="feature.title">
        <ui-heading :level="3" class="ui-feature-grid__item-heading">
          {{ feature.title }}
        </ui-heading>

        <ui-text tone="secondary">{{ feature.description }}</ui-text>
      </li>
    </ul>
  </section>
</template>

<style scoped>
@layer deansu.components {
  .ui-feature-grid {
    margin-top: var(--deansu-space-48);
    padding-top: var(--deansu-space-32);
    border-top: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  }

  .ui-feature-grid__heading {
    text-align: center;
  }

  .ui-feature-grid__items {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--deansu-space-32);
    margin: var(--deansu-space-32) 0 0;
    padding: 0;
    list-style: none;
  }

  .ui-feature-grid__items .ui-feature-grid__item-heading {
    font-size: var(--deansu-font-size-h4);
  }

  @media (max-width: 40rem) {
    .ui-feature-grid__heading {
      text-align: start;
    }

    .ui-feature-grid__items {
      grid-template-columns: minmax(0, 1fr);
    }
  }
}
</style>
