<script setup lang="ts">
import { computed } from 'vue'

type DimensionKind = 'spacing' | 'sizing' | 'layout'
type DimensionShape = 'bar' | 'square' | 'control'

interface DimensionGroup {
  readonly title: string
  readonly shape: DimensionShape
  readonly tokens: readonly string[]
}

const props = defineProps<{
  readonly kind: DimensionKind
}>()

function createTokens(prefix: string, values: readonly number[]): readonly string[] {
  return values.map((value) => `${prefix}-${value}`)
}

const foundations: Record<DimensionKind, readonly DimensionGroup[]> = {
  spacing: [
    {
      title: 'Spacing scale',
      shape: 'bar',
      tokens: createTokens('space', [0, 2, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 128]),
    },
    {
      title: 'Layout spacing',
      shape: 'bar',
      tokens: ['layout-gutter', 'layout-section-gap'],
    },
  ],
  sizing: [
    {
      title: 'Size scale',
      shape: 'square',
      tokens: createTokens('size', [12, 16, 20, 24, 28, 32, 36, 40, 44, 48, 56, 64, 80, 96]),
    },
    {
      title: 'Icon sizes',
      shape: 'square',
      tokens: ['icon-size-sm', 'icon-size-md', 'icon-size-lg'],
    },
    {
      title: 'Control heights',
      shape: 'control',
      tokens: ['control-height-sm', 'control-height-md', 'control-height-lg'],
    },
  ],
  layout: [
    {
      title: 'Width scale',
      shape: 'bar',
      tokens: createTokens('width', [320, 480, 768, 1024, 1280, 1536]),
    },
    {
      title: 'Layout widths',
      shape: 'bar',
      tokens: ['layout-content-width', 'layout-reading-width'],
    },
  ],
}

const groups = computed(() => foundations[props.kind])
</script>

<template>
  <div class="dimension-foundations">
    <p v-if="kind === 'layout'" class="dimension-foundations__description">
      Width samples are constrained by the available preview width.
    </p>

    <section v-for="group in groups" :key="group.title">
      <h2 class="dimension-foundations__heading">
        {{ group.title }}
      </h2>

      <ul class="dimension-foundations__samples">
        <li v-for="token in group.tokens" :key="token" class="dimension-foundations__row">
          <code>--deansu-{{ token }}</code>

          <div class="dimension-foundations__track" aria-hidden="true">
            <span
              class="dimension-foundations__sample"
              :class="[
                `dimension-foundations__sample--${group.shape}`,
                `dimension-foundations__token--${token}`,
              ]"
            />
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.dimension-foundations {
  display: grid;
  gap: var(--deansu-space-32);
  color: var(--deansu-color-text);
}

.dimension-foundations__description {
  margin: 0;
  color: var(--deansu-color-text-secondary);
}

.dimension-foundations__heading {
  margin: 0 0 var(--deansu-space-16);
  font-size: var(--deansu-font-size-h3);
  font-weight: var(--deansu-font-weight-semibold);
}

.dimension-foundations__samples {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
}

.dimension-foundations__row {
  display: grid;
  grid-template-columns: minmax(0, 18rem) minmax(0, 1fr);
  align-items: center;
  gap: var(--deansu-space-16);
  padding-block: var(--deansu-space-12);
  border-bottom: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
}

.dimension-foundations__row code {
  color: var(--deansu-color-text-muted);
  font-family: var(--deansu-font-family-code);
  font-size: var(--deansu-font-size-caption);
  overflow-wrap: anywhere;
}

.dimension-foundations__track {
  display: flex;
  align-items: center;
  min-width: 0;
  min-height: var(--deansu-size-24);
  border-inline-start: var(--deansu-border-width-thin) solid var(--deansu-color-border);
}

.dimension-foundations__sample {
  display: block;
  background-color: var(--deansu-color-primary);
}

.dimension-foundations__sample--bar {
  inline-size: min(100%, var(--sample-size));
  block-size: var(--deansu-size-12);
}

.dimension-foundations__sample--square {
  inline-size: var(--sample-size);
  block-size: var(--sample-size);
}

.dimension-foundations__sample--control {
  inline-size: min(100%, var(--deansu-space-128));
  block-size: var(--sample-size);
  border-radius: var(--deansu-radius-md);
}

.dimension-foundations__token--space-0 {
  --sample-size: var(--deansu-space-0);
}

.dimension-foundations__token--space-2 {
  --sample-size: var(--deansu-space-2);
}

.dimension-foundations__token--space-4 {
  --sample-size: var(--deansu-space-4);
}

.dimension-foundations__token--space-6 {
  --sample-size: var(--deansu-space-6);
}

.dimension-foundations__token--space-8 {
  --sample-size: var(--deansu-space-8);
}

.dimension-foundations__token--space-12 {
  --sample-size: var(--deansu-space-12);
}

.dimension-foundations__token--space-16 {
  --sample-size: var(--deansu-space-16);
}

.dimension-foundations__token--space-20 {
  --sample-size: var(--deansu-space-20);
}

.dimension-foundations__token--space-24 {
  --sample-size: var(--deansu-space-24);
}

.dimension-foundations__token--space-32 {
  --sample-size: var(--deansu-space-32);
}

.dimension-foundations__token--space-40 {
  --sample-size: var(--deansu-space-40);
}

.dimension-foundations__token--space-48 {
  --sample-size: var(--deansu-space-48);
}

.dimension-foundations__token--space-64 {
  --sample-size: var(--deansu-space-64);
}

.dimension-foundations__token--space-80 {
  --sample-size: var(--deansu-space-80);
}

.dimension-foundations__token--space-96 {
  --sample-size: var(--deansu-space-96);
}

.dimension-foundations__token--space-128 {
  --sample-size: var(--deansu-space-128);
}

.dimension-foundations__token--size-12 {
  --sample-size: var(--deansu-size-12);
}

.dimension-foundations__token--size-16 {
  --sample-size: var(--deansu-size-16);
}

.dimension-foundations__token--size-20 {
  --sample-size: var(--deansu-size-20);
}

.dimension-foundations__token--size-24 {
  --sample-size: var(--deansu-size-24);
}

.dimension-foundations__token--size-28 {
  --sample-size: var(--deansu-size-28);
}

.dimension-foundations__token--size-32 {
  --sample-size: var(--deansu-size-32);
}

.dimension-foundations__token--size-36 {
  --sample-size: var(--deansu-size-36);
}

.dimension-foundations__token--size-40 {
  --sample-size: var(--deansu-size-40);
}

.dimension-foundations__token--size-44 {
  --sample-size: var(--deansu-size-44);
}

.dimension-foundations__token--size-48 {
  --sample-size: var(--deansu-size-48);
}

.dimension-foundations__token--size-56 {
  --sample-size: var(--deansu-size-56);
}

.dimension-foundations__token--size-64 {
  --sample-size: var(--deansu-size-64);
}

.dimension-foundations__token--size-80 {
  --sample-size: var(--deansu-size-80);
}

.dimension-foundations__token--size-96 {
  --sample-size: var(--deansu-size-96);
}

.dimension-foundations__token--icon-size-sm {
  --sample-size: var(--deansu-icon-size-sm);
}

.dimension-foundations__token--icon-size-md {
  --sample-size: var(--deansu-icon-size-md);
}

.dimension-foundations__token--icon-size-lg {
  --sample-size: var(--deansu-icon-size-lg);
}

.dimension-foundations__token--control-height-sm {
  --sample-size: var(--deansu-control-height-sm);
}

.dimension-foundations__token--control-height-md {
  --sample-size: var(--deansu-control-height-md);
}

.dimension-foundations__token--control-height-lg {
  --sample-size: var(--deansu-control-height-lg);
}

.dimension-foundations__token--width-320 {
  --sample-size: var(--deansu-width-320);
}

.dimension-foundations__token--width-480 {
  --sample-size: var(--deansu-width-480);
}

.dimension-foundations__token--width-768 {
  --sample-size: var(--deansu-width-768);
}

.dimension-foundations__token--width-1024 {
  --sample-size: var(--deansu-width-1024);
}

.dimension-foundations__token--width-1280 {
  --sample-size: var(--deansu-width-1280);
}

.dimension-foundations__token--width-1536 {
  --sample-size: var(--deansu-width-1536);
}

.dimension-foundations__token--layout-gutter {
  --sample-size: var(--deansu-layout-gutter);
}

.dimension-foundations__token--layout-section-gap {
  --sample-size: var(--deansu-layout-section-gap);
}

.dimension-foundations__token--layout-content-width {
  --sample-size: var(--deansu-layout-content-width);
}

.dimension-foundations__token--layout-reading-width {
  --sample-size: var(--deansu-layout-reading-width);
}

@media (max-width: 40rem) {
  .dimension-foundations__row {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--deansu-space-8);
  }
}
</style>
