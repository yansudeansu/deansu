<script setup lang="ts">
import { UiHeading, UiText, type UiTextVariant } from '@deansu/ui'

const headingLevels = [1, 2, 3, 4, 5, 6] as const

const textSamples: readonly {
  readonly variant: UiTextVariant
  readonly content: string
}[] = [
  { variant: 'lead', content: 'Understand how styles connect across your project.' },
  { variant: 'body', content: 'Trace CSS declarations to their source.' },
  { variant: 'label', content: 'Analyze styles' },
  { variant: 'caption', content: 'Analysis completed successfully.' },
  { variant: 'code', content: 'deansu analyze .' },
]

const fontWeights = ['normal', 'medium', 'semibold', 'bold'] as const
</script>

<template>
  <div class="typography-foundations">
    <section>
      <h2 class="typography-foundations__heading">Heading scale</h2>

      <ul class="typography-foundations__samples">
        <li class="typography-foundations__sample">
          <code>--deansu-font-size-display</code>

          <ui-heading
            :level="1"
            variant="display"
            class="typography-foundations__example"
            aria-hidden="true"
          >
            Understand your CSS.
          </ui-heading>
        </li>

        <li v-for="level in headingLevels" :key="level" class="typography-foundations__sample">
          <code>--deansu-font-size-h{{ level }}</code>

          <ui-heading :level="level" class="typography-foundations__example" aria-hidden="true">
            Heading {{ level }}
          </ui-heading>
        </li>
      </ul>
    </section>

    <section>
      <h2 class="typography-foundations__heading">Text styles</h2>

      <ul class="typography-foundations__samples">
        <li
          v-for="sample in textSamples"
          :key="sample.variant"
          class="typography-foundations__sample"
        >
          <code>--deansu-font-size-{{ sample.variant }}</code>

          <ui-text :variant="sample.variant">
            {{ sample.content }}
          </ui-text>
        </li>
      </ul>
    </section>

    <section>
      <h2 class="typography-foundations__heading">Text tones</h2>

      <ul class="typography-foundations__samples">
        <li class="typography-foundations__sample">
          <code>--deansu-color-text</code>
          <ui-text>Default text</ui-text>
        </li>

        <li class="typography-foundations__sample">
          <code>--deansu-color-text-secondary</code>
          <ui-text tone="secondary">Secondary text</ui-text>
        </li>

        <li class="typography-foundations__sample">
          <code>--deansu-color-text-muted</code>
          <ui-text tone="muted">Muted text</ui-text>
        </li>
      </ul>
    </section>

    <section>
      <h2 class="typography-foundations__heading">Font weights</h2>

      <ul class="typography-foundations__samples">
        <li v-for="weight in fontWeights" :key="weight" class="typography-foundations__sample">
          <code>--deansu-font-weight-{{ weight }}</code>

          <span :class="`typography-foundations__weight--${weight}`"> Understand your CSS. </span>
        </li>
      </ul>
    </section>

    <section>
      <h2 class="typography-foundations__heading">Font families</h2>

      <ul class="typography-foundations__samples">
        <li class="typography-foundations__sample">
          <code>--deansu-font-family-heading</code>
          <span class="typography-foundations__family--heading">Understand your CSS.</span>
        </li>

        <li class="typography-foundations__sample">
          <code>--deansu-font-family-body</code>
          <ui-text>Discover relationships between styles.</ui-text>
        </li>

        <li class="typography-foundations__sample">
          <code>--deansu-font-family-code</code>
          <ui-text variant="code">.button {{ '{ color: var(--color-primary); }' }}</ui-text>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.typography-foundations {
  display: grid;
  gap: var(--deansu-space-32);
  color: var(--deansu-color-text);
}

.typography-foundations__heading {
  margin: 0 0 var(--deansu-space-16);
  font-size: var(--deansu-font-size-h3);
  font-weight: var(--deansu-font-weight-semibold);
}

.typography-foundations__samples {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
}

.typography-foundations__sample {
  display: grid;
  grid-template-columns: minmax(0, 18rem) minmax(0, 1fr);
  align-items: baseline;
  gap: var(--deansu-space-16);
  padding-block: var(--deansu-space-16);
  border-bottom: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
}

.typography-foundations__sample code {
  color: var(--deansu-color-text-muted);
  font-family: var(--deansu-font-family-code);
  font-size: var(--deansu-font-size-caption);
  overflow-wrap: anywhere;
}

.typography-foundations__example {
  margin: 0;
}

.typography-foundations__weight--normal {
  font-weight: var(--deansu-font-weight-normal);
}

.typography-foundations__weight--medium {
  font-weight: var(--deansu-font-weight-medium);
}

.typography-foundations__weight--semibold {
  font-weight: var(--deansu-font-weight-semibold);
}

.typography-foundations__weight--bold {
  font-weight: var(--deansu-font-weight-bold);
}

.typography-foundations__family--heading {
  font-family: var(--deansu-font-family-heading);
}

@media (max-width: 40rem) {
  .typography-foundations__sample {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--deansu-space-8);
  }
}
</style>
