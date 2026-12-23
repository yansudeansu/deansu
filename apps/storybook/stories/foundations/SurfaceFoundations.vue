<script setup lang="ts">
const borderWidths = ['none', 'thin', 'medium', 'thick'] as const
const radii = ['none', 'xs', 'sm', 'md', 'lg', 'xl', '2xl', 'full'] as const
const elevations = [0, 1, 2, 3, 4, 5] as const
</script>

<template>
  <div class="surface-foundations">
    <section>
      <h2 class="surface-foundations__heading">Border widths</h2>

      <ul class="surface-foundations__samples">
        <li v-for="width in borderWidths" :key="width" class="surface-foundations__item">
          <span
            class="surface-foundations__sample surface-foundations__sample--border"
            :class="`surface-foundations__border--${width}`"
            aria-hidden="true"
          />

          <code>--deansu-border-width-{{ width }}</code>
        </li>
      </ul>
    </section>

    <section>
      <h2 class="surface-foundations__heading">Border radii</h2>

      <ul class="surface-foundations__samples">
        <li v-for="radius in radii" :key="radius" class="surface-foundations__item">
          <span
            class="surface-foundations__sample surface-foundations__sample--radius"
            :class="`surface-foundations__radius--${radius}`"
            aria-hidden="true"
          />

          <code>--deansu-radius-{{ radius }}</code>
        </li>
      </ul>
    </section>

    <section>
      <h2 class="surface-foundations__heading">Elevation</h2>

      <ul class="surface-foundations__samples">
        <li v-for="elevation in elevations" :key="elevation" class="surface-foundations__item">
          <span
            class="surface-foundations__sample surface-foundations__sample--elevation"
            :class="`surface-foundations__elevation--${elevation}`"
            aria-hidden="true"
          />

          <code>--deansu-shadow-{{ elevation }}</code>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.surface-foundations {
  display: grid;
  gap: var(--deansu-space-48);
  color: var(--deansu-color-text);
}

.surface-foundations__heading {
  margin: 0 0 var(--deansu-space-24);
  font-size: var(--deansu-font-size-h3);
  font-weight: var(--deansu-font-weight-semibold);
}

.surface-foundations__samples {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 10rem), 1fr));
  gap: var(--deansu-space-24);
  margin: 0;
  padding: 0;
  list-style: none;
}

.surface-foundations__item {
  display: grid;
  gap: var(--deansu-space-12);
  min-width: 0;
}

.surface-foundations__item code {
  color: var(--deansu-color-text-muted);
  font-family: var(--deansu-font-family-code);
  font-size: var(--deansu-font-size-caption);
  overflow-wrap: anywhere;
}

.surface-foundations__sample {
  display: block;
  width: 100%;
  height: var(--deansu-size-80);
  background-color: var(--deansu-color-surface);
}

.surface-foundations__sample--border {
  border-style: solid;
  border-color: var(--deansu-color-border-strong);
  border-radius: var(--deansu-radius-md);
}

.surface-foundations__border--none {
  border-width: var(--deansu-border-width-none);
}

.surface-foundations__border--thin {
  border-width: var(--deansu-border-width-thin);
}

.surface-foundations__border--medium {
  border-width: var(--deansu-border-width-medium);
}

.surface-foundations__border--thick {
  border-width: var(--deansu-border-width-thick);
}

.surface-foundations__sample--radius {
  border: var(--deansu-border-width-thin) solid var(--deansu-color-border-strong);
  background-color: var(--deansu-color-primary-subtle);
}

.surface-foundations__radius--none {
  border-radius: var(--deansu-radius-none);
}

.surface-foundations__radius--xs {
  border-radius: var(--deansu-radius-xs);
}

.surface-foundations__radius--sm {
  border-radius: var(--deansu-radius-sm);
}

.surface-foundations__radius--md {
  border-radius: var(--deansu-radius-md);
}

.surface-foundations__radius--lg {
  border-radius: var(--deansu-radius-lg);
}

.surface-foundations__radius--xl {
  border-radius: var(--deansu-radius-xl);
}

.surface-foundations__radius--2xl {
  border-radius: var(--deansu-radius-2xl);
}

.surface-foundations__radius--full {
  border-radius: var(--deansu-radius-full);
}

.surface-foundations__sample--elevation {
  border: var(--deansu-border-width-thin) solid var(--deansu-color-border-subtle);
  border-radius: var(--deansu-radius-md);
}

.surface-foundations__elevation--0 {
  box-shadow: var(--deansu-shadow-0);
}

.surface-foundations__elevation--1 {
  box-shadow: var(--deansu-shadow-1);
}

.surface-foundations__elevation--2 {
  box-shadow: var(--deansu-shadow-2);
}

.surface-foundations__elevation--3 {
  box-shadow: var(--deansu-shadow-3);
}

.surface-foundations__elevation--4 {
  box-shadow: var(--deansu-shadow-4);
}

.surface-foundations__elevation--5 {
  box-shadow: var(--deansu-shadow-5);
}
</style>
